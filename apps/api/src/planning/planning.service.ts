import { Inject, Injectable } from '@nestjs/common';
import { fromIsoDate, monthOf, todayIn, toIsoDate, withinMonth, type IsoDate } from '../common/dates.js';
import { PRIMARY_CURRENCY } from '../common/money.js';
import type { DueSchedule, OneOff } from '../common/recurrence.js';
import { dueScheduleOf } from '../common/recurring.js';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { Prisma, type Commitment } from '../generated/prisma/client.js';
import type { ReportedExpenseCategory } from '../generated/prisma/enums.js';
import { IncomesService } from '../incomes/incomes.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { plannedSaving } from '../savings/goal-outlook.js';
import { scheduleOf } from '../subscriptions/subscriptions.mapper.js';
import type { Actuals, Plan, PlannedItem } from './plan.js';

const SCHEDULED = { status: 'ACTIVE', nextDate: { not: null } } as const;

export interface EstimatedBalance {
  recorded: Prisma.Decimal;
  asOf: IsoDate;
  estimated: Prisma.Decimal;
}

/** Source unique de tout ce qui est prévu : dashboard, dépenses, budget et simulations. */
@Injectable()
export class PlanningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly incomes: IncomesService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  today(): IsoDate {
    return todayIn(this.config.timezone);
  }

  async loadPlan(userId: string): Promise<Plan> {
    const orderBy = { name: 'asc' } as const;
    const [subscriptions, recurring, sources, commitments, limits, goals] = await Promise.all([
      this.prisma.subscription.findMany({ where: { userId, archivedAt: null }, orderBy }),
      this.prisma.recurringExpense.findMany({ where: { userId, ...SCHEDULED }, orderBy }),
      this.incomes.listEstimated(userId),
      this.prisma.commitment.findMany({ where: { userId, decided: true }, orderBy }),
      this.prisma.budgetLimit.findMany({ where: { userId } }),
      this.prisma.savingsGoal.findMany({
        where: { userId, closedAt: null, monthlyContribution: { not: null } },
        include: { movements: true },
      }),
    ]);

    const items: PlannedItem[] = [];
    const plan = (item: Omit<PlannedItem, 'schedule'>, schedule: DueSchedule | null) => {
      if (schedule) items.push({ ...item, schedule });
    };
    for (const row of subscriptions) {
      const { id, name, currency, price: amount } = row;
      plan({ kind: 'subscription', id, name, currency, amount, isGross: false, category: 'SUBSCRIPTIONS' }, scheduleOf(row));
    }
    for (const row of recurring) {
      const { id, name, currency, amount, category } = row;
      plan({ kind: 'expense', id, name, currency, amount, isGross: false, category }, dueScheduleOf(row));
    }
    for (const { source, estimate } of sources) {
      const { id, name, currency } = source;
      const isGross = estimate.kind === 'GROSS';
      plan({ kind: 'income', id, name, currency, amount: estimate.amount, isGross, category: null }, dueScheduleOf(source));
    }
    items.push(...commitments.map(toPlannedItem));
    const today = this.today();
    const savings = goals.flatMap((goal) => plannedSaving(goal, today) ?? []);
    return { items, savings, limits: new Map(limits.map(({ category, amount }) => [category, amount])) };
  }

  /** Montants réels du mois en cours, en dollars canadiens. */
  async loadActuals(userId: string): Promise<Actuals> {
    const range = withinMonth(monthOf(this.today()));
    const [received, expenses, payments] = await Promise.all([
      this.prisma.incomeReceipt.aggregate({
        where: { userId, currency: PRIMARY_CURRENCY, receivedOn: range },
        _sum: { amount: true },
      }),
      this.prisma.expense.groupBy({
        by: ['category'],
        where: { userId, currency: PRIMARY_CURRENCY, spentOn: range },
        _sum: { amount: true },
      }),
      this.prisma.subscriptionPayment.aggregate({
        where: { subscription: { userId }, currency: PRIMARY_CURRENCY, paidOn: range },
        _sum: { amount: true },
      }),
    ]);
    const spentByCategory = new Map<ReportedExpenseCategory, Prisma.Decimal>(
      expenses.map(({ category, _sum }) => [category, _sum.amount ?? new Prisma.Decimal(0)]),
    );
    if (payments._sum.amount) spentByCategory.set('SUBSCRIPTIONS', payments._sum.amount);
    return {
      received: received._sum.amount ?? new Prisma.Decimal(0),
      spent: Prisma.Decimal.sum(0, ...spentByCategory.values()),
      spentByCategory,
    };
  }

  /**
   * Solde relevé, corrigé des mouvements réels enregistrés depuis. Le jour du relevé, seuls
   * comptent les mouvements saisis après lui : les autres y figurent déjà.
   */
  async loadBalance(userId: string): Promise<EstimatedBalance | null> {
    const balance = await this.prisma.accountBalance.findUnique({ where: { userId } });
    if (!balance) return null;
    const datedSince = <Field extends string>(field: Field) => ({
      OR: [
        { [field]: { gt: balance.asOf } },
        { [field]: balance.asOf, createdAt: { gt: balance.recordedAt } },
      ],
    });
    const since = <Field extends string>(field: Field) => ({ currency: PRIMARY_CURRENCY, ...datedSince(field) });
    const _sum = { amount: true } as const;
    const [received, spent, paid, saved] = await Promise.all([
      this.prisma.incomeReceipt.aggregate({ where: { userId, ...since('receivedOn') }, _sum }),
      this.prisma.expense.aggregate({ where: { userId, ...since('spentOn') }, _sum }),
      this.prisma.subscriptionPayment.aggregate({ where: { subscription: { userId }, ...since('paidOn') }, _sum }),
      this.prisma.savingsMovement.aggregate({ where: { goal: { userId }, ...datedSince('movedOn') }, _sum }),
    ]);
    return {
      recorded: balance.amount,
      asOf: toIsoDate(balance.asOf),
      estimated: balance.amount
        .add(received._sum.amount ?? 0)
        .sub(spent._sum.amount ?? 0)
        .sub(paid._sum.amount ?? 0)
        .sub(saved._sum.amount ?? 0),
    };
  }

  async saveBalance(userId: string, amount: string, asOf: IsoDate): Promise<void> {
    const data = { amount, asOf: fromIsoDate(asOf), recordedAt: new Date() };
    await this.prisma.accountBalance.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  }
}

export function commitmentSchedule({ plannedOn, intervalUnit, intervalCount }: Commitment): DueSchedule | OneOff {
  const next = toIsoDate(plannedOn);
  if (!intervalUnit || !intervalCount) return { interval: null, next };
  return { interval: { unit: intervalUnit, count: intervalCount }, anchor: next, next };
}

export function toPlannedItem(commitment: Commitment): PlannedItem {
  const { id, name, currency, amount, category } = commitment;
  return { kind: 'commitment', id, name, currency, amount, isGross: false, category, schedule: commitmentSchedule(commitment) };
}
