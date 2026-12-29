import { Inject, Injectable } from '@nestjs/common';
import { addDays, addMonths, monthOf, todayIn, type IsoDate } from '../common/dates.js';
import { CurrencyTotals, formatAmount, PRIMARY_CURRENCY, type MoneyDto } from '../common/money.js';
import { annualAmount, monthlyAmount, occurrences, type DueSchedule } from '../common/recurrence.js';
import { dueScheduleOf } from '../common/recurring.js';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { ExpensesService } from '../expenses/expenses.service.js';
import type { Prisma, Subscription } from '../generated/prisma/client.js';
import type { SubscriptionCategory } from '../generated/prisma/enums.js';
import { IncomesService } from '../incomes/incomes.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { intervalOf, scheduleOf } from '../subscriptions/subscriptions.mapper.js';
import type { DashboardDto, DueItemDto, DueKind, SubscriptionSummaryDto } from './dashboard.dto.js';

const FORECAST_MONTHS = 12;

interface PlannedItem {
  kind: DueKind;
  id: string;
  name: string;
  currency: string;
  amount: Prisma.Decimal;
  isGross: boolean;
  schedule: DueSchedule;
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly incomes: IncomesService,
    private readonly expenses: ExpensesService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async get(userId: string): Promise<DashboardDto> {
    const today = todayIn(this.config.timezone);
    const month = monthOf(today);
    const [subscriptions, recurring, sources, income, spending] = await Promise.all([
      this.prisma.subscription.findMany({ where: { userId, archivedAt: null }, orderBy: { name: 'asc' } }),
      this.prisma.recurringExpense.findMany({ where: { userId }, orderBy: { name: 'asc' } }),
      this.incomes.listEstimated(userId),
      this.incomes.overview(userId, month),
      this.expenses.overview(userId, month),
    ]);

    const planned: PlannedItem[] = [];
    const plan = (item: Omit<PlannedItem, 'schedule'>, schedule: DueSchedule | null) => {
      if (schedule) planned.push({ ...item, schedule });
    };
    for (const row of subscriptions) {
      const { id, name, currency, price: amount } = row;
      plan({ kind: 'subscription', id, name, currency, amount, isGross: false }, scheduleOf(row));
    }
    for (const row of recurring) {
      const { id, name, currency, amount } = row;
      plan({ kind: 'expense', id, name, currency, amount, isGross: false }, dueScheduleOf(row));
    }
    for (const { source, estimate } of sources) {
      const { id, name, currency } = source;
      const isGross = estimate.kind === 'GROSS';
      plan({ kind: 'income', id, name, currency, amount: estimate.amount, isGross }, dueScheduleOf(source));
    }

    return {
      today,
      isEmpty:
        subscriptions.length + recurring.length + sources.length + income.receipts.length + spending.expenses.length === 0,
      month: {
        received: income.received,
        incomeExpected: income.expected,
        spent: spending.spent,
        spendingExpected: spending.expected,
        balance: balance([income.received], [spending.spent]),
        projectedBalance: balance([income.received, income.expected], [spending.spent, spending.expected]),
      },
      subscriptions: summarize(subscriptions),
      ...upcoming(planned, today),
      forecast: forecast(planned, month.start),
    };
  }
}

function balance(incomes: MoneyDto[][], expenses: MoneyDto[][]): MoneyDto[] {
  const totals = new CurrencyTotals();
  for (const { currency, amount } of incomes.flat()) totals.add(currency, amount);
  for (const { currency, amount } of expenses.flat()) totals.add(currency, `-${amount}`);
  return totals.toJSON();
}

function summarize(subscriptions: Subscription[]): SubscriptionSummaryDto {
  const monthly = new CurrencyTotals();
  const annual = new CurrencyTotals();
  const unusedMonthly = new CurrencyTotals();
  const categories = new Map<SubscriptionCategory, CurrencyTotals>();
  const active = subscriptions.filter(({ status }) => status === 'ACTIVE');

  for (const subscription of active) {
    const { price, currency, category, usage } = subscription;
    const perMonth = monthlyAmount(price, intervalOf(subscription));
    monthly.add(currency, perMonth);
    annual.add(currency, annualAmount(price, intervalOf(subscription)));
    if (usage === 'UNUSED') unusedMonthly.add(currency, perMonth);
    categories.set(category, (categories.get(category) ?? new CurrencyTotals()).add(currency, perMonth));
  }

  return {
    activeCount: active.length,
    upcomingCount: subscriptions.filter(({ status }) => status === 'UPCOMING').length,
    unusedCount: active.filter(({ usage }) => usage === 'UNUSED').length,
    monthlyCost: monthly.toJSON(),
    annualCost: annual.toJSON(),
    unusedMonthlyCost: unusedMonthly.toJSON(),
    byCategory: [...categories]
      .sort(([, a], [, b]) => b.get(PRIMARY_CURRENCY).cmp(a.get(PRIMARY_CURRENCY)))
      .map(([category, totals]) => ({ category, monthly: totals.toJSON() })),
  };
}

function upcoming(planned: PlannedItem[], today: IsoDate): Pick<DashboardDto, 'toConfirm' | 'next30Days'> {
  const toConfirm: DueItemDto[] = [];
  const next30Days: DueItemDto[] = [];
  for (const { schedule, amount, ...item } of planned) {
    const toDue = (date: IsoDate): DueItemDto => ({ ...item, amount: formatAmount(amount), date });
    if (schedule.next <= today) toConfirm.push(toDue(schedule.next));
    const dates = occurrences(schedule, schedule.next, addDays(today, 30)).filter((date) => date > today);
    next30Days.push(...dates.map(toDue));
  }
  const byDate = (a: DueItemDto, b: DueItemDto) => a.date.localeCompare(b.date);
  return { toConfirm: toConfirm.sort(byDate), next30Days: next30Days.sort(byDate) };
}

function forecast(planned: PlannedItem[], monthStart: IsoDate): DashboardDto['forecast'] {
  const months = new Map(
    Array.from({ length: FORECAST_MONTHS }, (_, index) => [
      addMonths(monthStart, index + 1).slice(0, 7),
      new CurrencyTotals(),
    ]),
  );
  const { end } = monthOf(addMonths(monthStart, FORECAST_MONTHS));
  for (const { kind, schedule, currency, amount } of planned) {
    if (kind === 'income') continue;
    for (const date of occurrences(schedule, schedule.next, end)) {
      months.get(date.slice(0, 7))?.add(currency, amount);
    }
  }
  return [...months].map(([month, totals]) => ({ month, total: totals.toJSON() }));
}
