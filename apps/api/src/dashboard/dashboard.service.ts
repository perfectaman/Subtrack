import { Injectable } from '@nestjs/common';
import { BudgetService } from '../budget/budget.service.js';
import { CardsService } from '../cards/cards.service.js';
import { addDays, addMonths, monthOf, startOfMonth, type IsoDate } from '../common/dates.js';
import { CurrencyTotals, formatAmount, PRIMARY_CURRENCY, type MoneyDto } from '../common/money.js';
import { annualAmount, datesUntil, monthlyAmount } from '../common/recurrence.js';
import { ExpensesService } from '../expenses/expenses.service.js';
import type { Subscription } from '../generated/prisma/client.js';
import type { SubscriptionCategory } from '../generated/prisma/enums.js';
import { IncomesService } from '../incomes/incomes.service.js';
import { cardPayments, FORECAST_MONTHS, monthOutlook, type Plan } from '../planning/plan.js';
import { PlanningService } from '../planning/planning.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SafetyService } from '../safety/safety.service.js';
import { SavingsService } from '../savings/savings.service.js';
import { intervalOf } from '../subscriptions/subscriptions.mapper.js';
import type { DashboardDto, DueItemDto, SubscriptionSummaryDto } from './dashboard.dto.js';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly incomes: IncomesService,
    private readonly expenses: ExpensesService,
    private readonly planning: PlanningService,
    private readonly budget: BudgetService,
    private readonly savings: SavingsService,
    private readonly safety: SafetyService,
    private readonly cards: CardsService,
  ) {}

  async get(userId: string): Promise<DashboardDto> {
    const today = this.planning.today();
    const month = monthOf(today);
    const [subscriptions, plan, income, spending, budget, forecast, savings, safety, cards] = await Promise.all([
      this.prisma.subscription.findMany({ where: { userId, archivedAt: null }, orderBy: { name: 'asc' } }),
      this.planning.loadPlan(userId),
      this.incomes.overview(userId, month),
      this.expenses.overview(userId, month),
      this.budget.overview(userId, month),
      this.budget.forecast(userId),
      this.savings.overview(userId),
      this.safety.summary(userId),
      this.cards.overview(userId),
    ]);

    return {
      today,
      isEmpty:
        subscriptions.length +
          spending.recurring.length +
          income.sources.length +
          income.receipts.length +
          spending.expenses.length +
          plan.items.length +
          savings.goals.length +
          plan.limits.size +
          cards.cards.length ===
          0 && !forecast.balance,
      month: {
        received: income.received,
        incomeExpected: income.expected,
        spent: spending.spent,
        spendingExpected: spending.expected,
        reserved: spending.reserved,
        balance: balance([income.received], [spending.spent]),
        projectedBalance: balance([income.received, income.expected], [spending.spent, spending.expected]),
      },
      budget: {
        estimatedBalance: forecast.balance?.estimated ?? null,
        monthEndBalance: forecast.months[0]?.endBalance ?? null,
        savingsCapacity: forecast.hasIncome ? forecast.savingsCapacity : null,
        plannedSavings: forecast.plannedSavings,
        alerts: budget.categories.filter(({ status }) => status !== 'OK'),
      },
      savings,
      safety,
      cards: plan.cards.length > 0 ? cards.totals : null,
      subscriptions: summarize(subscriptions),
      ...upcoming(plan, today),
      forecast: spendingForecast(plan, today),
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

function upcoming({ items, cards }: Plan, today: IsoDate): Pick<DashboardDto, 'toConfirm' | 'next30Days'> {
  const toConfirm: DueItemDto[] = [];
  const next30Days: DueItemDto[] = [];
  for (const { schedule, amount, kind, id, name, currency, isGross } of items) {
    const toDue = (date: IsoDate): DueItemDto => ({ kind, id, name, currency, isGross, amount: formatAmount(amount), date });
    if (schedule.next <= today) toConfirm.push(toDue(schedule.next));
    const dates = datesUntil(schedule, addDays(today, 30)).filter((date) => date > today);
    next30Days.push(...dates.map(toDue));
  }
  for (const card of cards) {
    for (const { date, amount } of cardPayments(card, today, addDays(today, 30))) {
      const due: DueItemDto = { kind: 'card', id: card.id, name: card.name, currency: PRIMARY_CURRENCY, isGross: false, amount: formatAmount(amount), date };
      (date <= today ? toConfirm : next30Days).push(due);
    }
  }
  const byDate = (a: DueItemDto, b: DueItemDto) => a.date.localeCompare(b.date);
  return { toConfirm: toConfirm.sort(byDate), next30Days: next30Days.sort(byDate) };
}

function spendingForecast(plan: Plan, today: IsoDate): DashboardDto['forecast'] {
  return Array.from({ length: FORECAST_MONTHS }, (_, index) => {
    const month = monthOf(addMonths(startOfMonth(today), index + 1));
    const { scheduled, reserved } = monthOutlook(plan, month, today);
    return { month: month.start.slice(0, 7), total: scheduled.add(PRIMARY_CURRENCY, reserved).toJSON() };
  });
}
