import { Inject, Injectable } from '@nestjs/common';
import { fromIsoDate, monthOf, todayIn, toIsoDate, withinMonth, type IsoDate } from '../common/dates.js';
import { PRIMARY_CURRENCY } from '../common/money.js';
import type { DueSchedule, OneOff } from '../common/recurrence.js';
import { dueScheduleOf } from '../common/recurring.js';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { Prisma, type Commitment, type CreditCard } from '../generated/prisma/client.js';
import type { ReportedExpenseCategory } from '../generated/prisma/enums.js';
import { IncomesService } from '../incomes/incomes.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { plannedSaving } from '../savings/goal-outlook.js';
import { scheduleOf } from '../subscriptions/subscriptions.mapper.js';
import { dueCardSchedule, plannedPayment } from '../cards/card-status.js';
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
    const [subscriptions, recurring, sources, commitments, limits, goals, cards] = await Promise.all([
      this.prisma.subscription.findMany({ where: { userId, archivedAt: null }, orderBy }),
      this.prisma.recurringExpense.findMany({ where: { userId, ...SCHEDULED }, orderBy }),
      this.incomes.listEstimated(userId),
      this.prisma.commitment.findMany({ where: { userId, decided: true }, orderBy }),
      this.prisma.budgetLimit.findMany({ where: { userId } }),
      this.prisma.savingsGoal.findMany({
        where: { userId, closedAt: null, monthlyContribution: { not: null } },
        include: { movements: true },
      }),
      this.loadCards(userId, { closedAt: null }),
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
    const plannedCards = cards.map(({ card, balance }) => ({
      id: card.id,
      name: `${card.bank} ${card.name}`,
      balance,
      payment: plannedPayment(card),
      schedule: dueCardSchedule(card),
    }));
    return { items, savings, cards: plannedCards, limits: new Map(limits.map(({ category, amount }) => [category, amount])) };
  }

  /** Cartes suivies et leur solde estimé : solde relevé, achats portés à la carte et paiements enregistrés depuis. */
  async loadCards(userId: string, where: Prisma.CreditCardWhereInput = {}): Promise<{ card: CreditCard; balance: Prisma.Decimal }[]> {
    const cards = await this.prisma.creditCard.findMany({ where: { ...where, userId }, orderBy: [{ bank: 'asc' }, { name: 'asc' }] });
    return Promise.all(
      cards.map(async (card) => {
        const since = datedAfter(card);
        const _sum = { amount: true } as const;
        const [expenses, subscriptions, payments] = await Promise.all([
          this.prisma.expense.aggregate({ where: { cardId: card.id, ...since('spentOn') }, _sum }),
          this.prisma.subscriptionPayment.aggregate({ where: { cardId: card.id, ...since('paidOn') }, _sum }),
          this.prisma.creditCardPayment.aggregate({ where: { cardId: card.id, ...since('paidOn') }, _sum }),
        ]);
        const balance = card.recordedBalance
          .add(expenses._sum.amount ?? 0)
          .add(subscriptions._sum.amount ?? 0)
          .sub(payments._sum.amount ?? 0);
        return { card, balance };
      }),
    );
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
    const datedSince = datedAfter(balance);
    const since = <Field extends string>(field: Field) => ({ currency: PRIMARY_CURRENCY, ...datedSince(field) });
    // Un achat porté à une carte suivie ne sort du compte qu'au paiement de la carte.
    const cardId = null;
    const _sum = { amount: true } as const;
    const [received, spent, paid, saved, cards] = await Promise.all([
      this.prisma.incomeReceipt.aggregate({ where: { userId, ...since('receivedOn') }, _sum }),
      this.prisma.expense.aggregate({ where: { userId, cardId, ...since('spentOn') }, _sum }),
      this.prisma.subscriptionPayment.aggregate({ where: { subscription: { userId }, cardId, ...since('paidOn') }, _sum }),
      this.prisma.savingsMovement.aggregate({ where: { goal: { userId }, ...datedSince('movedOn') }, _sum }),
      this.prisma.creditCardPayment.aggregate({ where: { card: { userId }, ...datedSince('paidOn') }, _sum }),
    ]);
    return {
      recorded: balance.amount,
      asOf: toIsoDate(balance.asOf),
      estimated: balance.amount
        .add(received._sum.amount ?? 0)
        .sub(spent._sum.amount ?? 0)
        .sub(paid._sum.amount ?? 0)
        .sub(saved._sum.amount ?? 0)
        .sub(cards._sum.amount ?? 0),
    };
  }

  async saveBalance(userId: string, amount: string, asOf: IsoDate): Promise<void> {
    const data = { amount, asOf: fromIsoDate(asOf), recordedAt: new Date() };
    await this.prisma.accountBalance.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  }
}

/**
 * Mouvements postérieurs à un solde relevé. Le jour du relevé, seuls comptent ceux qui ont été
 * saisis après lui : les autres y figurent déjà.
 */
const datedAfter =
  ({ asOf, recordedAt }: { asOf: Date; recordedAt: Date }) =>
  <Field extends string>(field: Field) => ({
    OR: [{ [field]: { gt: asOf } }, { [field]: asOf, createdAt: { gt: recordedAt } }],
  });

export function commitmentSchedule({ plannedOn, intervalUnit, intervalCount }: Commitment): DueSchedule | OneOff {
  const next = toIsoDate(plannedOn);
  if (!intervalUnit || !intervalCount) return { interval: null, next };
  return { interval: { unit: intervalUnit, count: intervalCount }, anchor: next, next };
}

export function toPlannedItem(commitment: Commitment): PlannedItem {
  const { id, name, currency, amount, category } = commitment;
  return { kind: 'commitment', id, name, currency, amount, isGross: false, category, schedule: commitmentSchedule(commitment) };
}
