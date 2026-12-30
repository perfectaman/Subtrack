import { Injectable, NotFoundException } from '@nestjs/common';
import type { MonthRange } from '../common/dates.js';
import { formatAmount, PRIMARY_CURRENCY } from '../common/money.js';
import { assertNotFuture } from '../common/settle-due.js';
import { ExpensesService } from '../expenses/expenses.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { ReportedExpenseCategory } from '../generated/prisma/enums.js';
import { cardPayments, monthOutlook, plannedSavings, project, projectionToJson, type AmountByCategory, type Plan } from '../planning/plan.js';
import { PlanningService } from '../planning/planning.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { BudgetCategoryDto, BudgetOverviewDto, ForecastDto, LimitStatus, SaveBalanceDto } from './budget.dto.js';

const zero = new Prisma.Decimal(0);

@Injectable()
export class BudgetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planning: PlanningService,
    private readonly expenses: ExpensesService,
  ) {}

  async overview(userId: string, month: MonthRange): Promise<BudgetOverviewDto> {
    const [plan, spending] = await Promise.all([
      this.planning.loadPlan(userId),
      this.expenses.overview(userId, month),
    ]);
    const spent = new Map(
      spending.byCategory.map(({ category, total }) => [
        category,
        new Prisma.Decimal(total.find(({ currency }) => currency === PRIMARY_CURRENCY)?.amount ?? 0),
      ]),
    );
    const { scheduledByCategory, scheduled } = monthOutlook(plan, month, this.planning.today(), spent);
    return {
      month: month.start.slice(0, 7),
      categories: compareWithLimits(plan.limits, spent, scheduledByCategory),
      hasOtherCurrencies: spending.spent.length > 1 || scheduled.toJSON().length > 1,
    };
  }

  async forecast(userId: string): Promise<ForecastDto> {
    const [plan, actuals, balance] = await Promise.all([
      this.planning.loadPlan(userId),
      this.planning.loadActuals(userId),
      this.planning.loadBalance(userId),
    ]);
    const today = this.planning.today();
    return {
      ...projectionToJson(project(plan, today, actuals, balance?.estimated ?? null)),
      balance: balance && {
        recorded: formatAmount(balance.recorded),
        asOf: balance.asOf,
        estimated: formatAmount(balance.estimated),
      },
      plannedSavings: formatAmount(plannedSavings(plan)),
      hasIncome: hasIncome(plan),
      unconfirmedCount:
        plan.items.filter(({ schedule }) => schedule.next <= today).length +
        plan.cards.filter((card) => cardPayments(card, today, today).length > 0).length,
      hasOtherCurrencies: plan.items.some(({ currency }) => currency !== PRIMARY_CURRENCY),
    };
  }

  async saveLimit(userId: string, category: ReportedExpenseCategory, amount: string): Promise<void> {
    await this.prisma.budgetLimit.upsert({
      where: { userId_category: { userId, category } },
      create: { userId, category, amount },
      update: { amount },
    });
  }

  async removeLimit(userId: string, category: ReportedExpenseCategory): Promise<void> {
    const { count } = await this.prisma.budgetLimit.deleteMany({ where: { userId, category } });
    if (count === 0) throw new NotFoundException('Cette catégorie n’a pas de limite.');
  }

  async saveBalance(userId: string, { amount, asOf }: SaveBalanceDto): Promise<void> {
    assertNotFuture(asOf, this.planning.today());
    await this.planning.saveBalance(userId, amount, asOf);
  }

  async removeBalance(userId: string): Promise<void> {
    await this.prisma.accountBalance.deleteMany({ where: { userId } });
  }
}

export const hasIncome = ({ items }: Plan) =>
  items.some(({ kind, isGross, currency }) => kind === 'income' && !isGross && currency === PRIMARY_CURRENCY);

/** Catégories limitées, de la plus entamée à la moins entamée, puis celles sans limite. */
export function compareWithLimits(
  limits: AmountByCategory,
  spent: AmountByCategory,
  scheduled: AmountByCategory,
): BudgetCategoryDto[] {
  const rows = [...new Set([...limits.keys(), ...spent.keys(), ...scheduled.keys()])].map((category) => {
    const limit = limits.get(category);
    const actual = spent.get(category) ?? zero;
    const planned = scheduled.get(category) ?? zero;
    return { category, limit, actual, planned, total: actual.add(planned) };
  });
  // Une limite à zéro est entièrement consommée dès le premier dollar.
  const share = ({ limit, total }: (typeof rows)[number]) =>
    !limit ? -1 : limit.isZero() ? (total.isZero() ? 0 : Infinity) : total.div(limit).toNumber();
  return rows
    .filter(({ limit, total }) => limit || !total.isZero())
    .sort((a, b) => (share(a) === share(b) ? b.total.cmp(a.total) : share(b) - share(a)))
    .map(({ category, limit, actual, planned, total }) => ({
      category,
      limit: limit ? formatAmount(limit) : null,
      spent: formatAmount(actual),
      scheduled: formatAmount(planned),
      remaining: limit ? formatAmount(limit.sub(total)) : null,
      status: statusOf(limit, actual, total),
    }));
}

function statusOf(limit: Prisma.Decimal | undefined, spent: Prisma.Decimal, total: Prisma.Decimal): LimitStatus {
  if (!limit || total.lte(limit)) return 'OK';
  return spent.gt(limit) ? 'OVER' : 'AT_RISK';
}
