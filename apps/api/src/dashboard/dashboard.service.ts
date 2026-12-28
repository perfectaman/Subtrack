import { Inject, Injectable } from '@nestjs/common';
import { addDays, addMonths, endOfMonth, fromIsoDate, startOfMonth, todayIn } from '../common/dates.js';
import { CurrencyTotals, formatAmount, PRIMARY_CURRENCY } from '../common/money.js';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import type { SubscriptionCategory } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { annualCost, monthlyCost, occurrences } from '../subscriptions/billing.js';
import { intervalOf, scheduleOf } from '../subscriptions/subscriptions.mapper.js';
import type { DashboardDto, DuePaymentDto } from './dashboard.dto.js';

const FORECAST_MONTHS = 12;

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async get(userId: string): Promise<DashboardDto> {
    const today = todayIn(this.config.timezone);
    const monthStart = startOfMonth(today);
    const monthEnd = endOfMonth(today);

    // Un paiement réel compte même si l'abonnement a depuis été annulé ou archivé.
    const [subscriptions, payments] = await Promise.all([
      this.prisma.subscription.findMany({ where: { userId, archivedAt: null }, orderBy: { name: 'asc' } }),
      this.prisma.subscriptionPayment.findMany({
        where: {
          subscription: { userId },
          paidOn: { gte: fromIsoDate(monthStart), lte: fromIsoDate(monthEnd) },
        },
      }),
    ]);

    const monthly = new CurrencyTotals();
    const annual = new CurrencyTotals();
    const unusedMonthly = new CurrencyTotals();
    const categories = new Map<SubscriptionCategory, CurrencyTotals>();
    const active = subscriptions.filter(({ status }) => status === 'ACTIVE');
    const unused = active.filter(({ usage }) => usage === 'UNUSED');

    for (const subscription of active) {
      const { price, currency, category } = subscription;
      const perMonth = monthlyCost(price, intervalOf(subscription));
      monthly.add(currency, perMonth);
      annual.add(currency, annualCost(price, intervalOf(subscription)));
      if (subscription.usage === 'UNUSED') unusedMonthly.add(currency, perMonth);
      const totals = categories.get(category) ?? new CurrencyTotals();
      categories.set(category, totals.add(currency, perMonth));
    }

    const expected = new CurrencyTotals();
    const forecast = new Map(
      Array.from({ length: FORECAST_MONTHS }, (_, index) => [
        addMonths(monthStart, index + 1).slice(0, 7),
        new CurrencyTotals(),
      ]),
    );
    const toConfirm: DuePaymentDto[] = [];
    const next30Days: DuePaymentDto[] = [];
    const horizon = addDays(today, 30);
    const forecastEnd = endOfMonth(addMonths(monthStart, FORECAST_MONTHS));

    for (const subscription of subscriptions) {
      const schedule = scheduleOf(subscription);
      if (!schedule) continue;
      const { id: subscriptionId, name, currency, price } = subscription;
      const toDue = (date: string) => ({ subscriptionId, name, currency, date, amount: formatAmount(price) });

      if (schedule.next <= today) toConfirm.push(toDue(schedule.next));
      for (const date of occurrences(schedule, schedule.next, forecastEnd)) {
        if (date > today && date <= horizon) next30Days.push(toDue(date));
        if (date >= monthStart && date <= monthEnd) expected.add(currency, price);
        forecast.get(date.slice(0, 7))?.add(currency, price);
      }
    }

    const byDate = (a: DuePaymentDto, b: DuePaymentDto) => a.date.localeCompare(b.date);
    const paid = new CurrencyTotals();
    for (const { currency, amount } of payments) paid.add(currency, amount);

    return {
      today,
      activeCount: active.length,
      upcomingCount: subscriptions.filter(({ status }) => status === 'UPCOMING').length,
      unusedCount: unused.length,
      monthlyCost: monthly.toJSON(),
      annualCost: annual.toJSON(),
      unusedMonthlyCost: unusedMonthly.toJSON(),
      byCategory: [...categories]
        .sort(([, a], [, b]) => b.get(PRIMARY_CURRENCY).cmp(a.get(PRIMARY_CURRENCY)))
        .map(([category, totals]) => ({ category, monthly: totals.toJSON() })),
      paidThisMonth: paid.toJSON(),
      expectedThisMonth: expected.toJSON(),
      toConfirm: toConfirm.sort(byDate),
      next30Days: next30Days.sort(byDate),
      forecast: [...forecast].map(([month, totals]) => ({ month, total: totals.toJSON() })),
    };
  }
}
