import { Injectable } from '@nestjs/common';
import { addDays, addMonths, fromIsoDate, monthOf, startOfMonth, toIsoDate, type IsoDate } from '../common/dates.js';
import { formatAmount, PRIMARY_CURRENCY } from '../common/money.js';
import { annualAmount, datesUntil, monthlyAmount, type RecurrenceInterval } from '../common/recurrence.js';
import { Prisma } from '../generated/prisma/client.js';
import type { ReportedExpenseCategory } from '../generated/prisma/enums.js';
import type { PlannedItem } from '../planning/plan.js';
import { PlanningService } from '../planning/planning.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { intervalOf } from '../subscriptions/subscriptions.mapper.js';
import type { AnalysisDto, IrregularBillDto, RisingCategoryDto } from './analysis.dto.js';

const HISTORY_MONTHS = 6;
const COMPARED_MONTHS = 3;

type Decimal = Prisma.Decimal;
type SpendingByMonth = Map<string, Map<ReportedExpenseCategory, Decimal>>;
const sum = (amounts: Iterable<Decimal>) => Prisma.Decimal.sum(0, ...amounts);

@Injectable()
export class AnalysisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planning: PlanningService,
  ) {}

  async get(userId: string): Promise<AnalysisDto> {
    const today = this.planning.today();
    const months = Array.from({ length: HISTORY_MONTHS }, (_, index) =>
      addMonths(startOfMonth(today), index - HISTORY_MONTHS + 1),
    );
    const since = { gte: fromIsoDate(addMonths(startOfMonth(today), 1 - HISTORY_MONTHS)) };
    const currency = PRIMARY_CURRENCY;
    const [receipts, expenses, payments, subscriptions, plan] = await Promise.all([
      this.prisma.incomeReceipt.findMany({ where: { userId, currency, receivedOn: since } }),
      this.prisma.expense.findMany({ where: { userId, currency, spentOn: since } }),
      this.prisma.subscriptionPayment.findMany({ where: { subscription: { userId }, currency, paidOn: since } }),
      this.prisma.subscription.findMany({ where: { userId, currency, archivedAt: null, status: 'ACTIVE' } }),
      this.planning.loadPlan(userId),
    ]);

    const spending: SpendingByMonth = new Map();
    const spend = (date: Date, category: ReportedExpenseCategory, amount: Decimal) => {
      const month = toIsoDate(date).slice(0, 7);
      const categories = spending.get(month) ?? new Map<ReportedExpenseCategory, Decimal>();
      spending.set(month, categories.set(category, amount.add(categories.get(category) ?? 0)));
    };
    for (const { spentOn, category, amount } of expenses) spend(spentOn, category, amount);
    for (const { paidOn, amount } of payments) spend(paidOn, 'SUBSCRIPTIONS', amount);

    const irregular = irregularBills(plan.items, today);
    return {
      history: months.map((start) => {
        const month = start.slice(0, 7);
        const received = receipts.filter(({ receivedOn }) => toIsoDate(receivedOn).startsWith(month));
        return {
          month,
          received: formatAmount(sum(received.map(({ amount }) => amount))),
          spent: formatAmount(sum(spending.get(month)?.values() ?? [])),
        };
      }),
      subscriptions: subscriptions
        .map((row) => ({ row, annual: annualAmount(row.price, intervalOf(row)) }))
        .sort((a, b) => b.annual.cmp(a.annual))
        .map(({ row, annual }) => ({
          id: row.id,
          name: row.name,
          usage: row.usage,
          monthly: formatAmount(monthlyAmount(row.price, intervalOf(row))),
          annual: formatAmount(annual),
        })),
      rising: risingCategories(spending, today),
      irregularBills: irregular,
      monthlySetAside: formatAmount(sum(irregular.map(({ total }) => new Prisma.Decimal(total))).div(12)),
    };
  }
}

/** Catégories dont le dernier mois complet dépasse la moyenne des trois mois précédents. */
export function risingCategories(spending: SpendingByMonth, today: IsoDate): RisingCategoryDto[] | null {
  const monthBefore = (offset: number) => addMonths(startOfMonth(today), -offset).slice(0, 7);
  const last = spending.get(monthBefore(1));
  const previous = Array.from({ length: COMPARED_MONTHS }, (_, index) => spending.get(monthBefore(index + 2)));
  // Un mois sans aucune saisie est un mois inconnu, pas un mois à zéro.
  if (!last || previous.some((month) => !month)) return null;
  return [...last]
    .map(([category, lastMonth]) => ({
      category,
      lastMonth,
      average: sum(previous.map((month) => month?.get(category) ?? new Prisma.Decimal(0))).div(COMPARED_MONTHS),
    }))
    .filter(({ lastMonth, average }) => lastMonth.gt(average))
    .sort((a, b) => b.lastMonth.sub(b.average).cmp(a.lastMonth.sub(a.average)))
    .map(({ category, lastMonth, average }) => ({
      category,
      lastMonth: formatAmount(lastMonth),
      average: formatAmount(average),
    }));
}

const isIrregular = (interval: RecurrenceInterval | null) =>
  !interval || interval.count > { DAY: 31, WEEK: 4, MONTH: 1, YEAR: 0 }[interval.unit];

function irregularBills(items: PlannedItem[], today: IsoDate): IrregularBillDto[] {
  const until = addDays(addMonths(today, 12), -1);
  return items
    .filter(({ kind, currency, schedule }) => kind !== 'income' && currency === PRIMARY_CURRENCY && isIrregular(schedule.interval))
    .flatMap(({ kind, id, name, amount, schedule }) => {
      const dates = datesUntil(schedule, until).filter((date) => date >= monthOf(today).start);
      return dates[0] ? [{ kind, id, name, date: dates[0], total: formatAmount(amount.mul(dates.length)) }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
