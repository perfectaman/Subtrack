import { toIsoDate, type IsoDate } from '../common/dates.js';
import { formatAmount } from '../common/money.js';
import type { Subscription, SubscriptionPayment } from '../generated/prisma/client.js';
import { annualCost, monthlyCost, type BillingInterval, type BillingSchedule } from './billing.js';
import type { PaymentDto, SubscriptionDto } from './subscriptions.dto.js';

const optionalIsoDate = (date: Date | null) => (date ? toIsoDate(date) : null);

export const intervalOf = (subscription: Subscription): BillingInterval => ({
  unit: subscription.intervalUnit,
  count: subscription.intervalCount,
});

/** Calendrier de facturation, ou null si aucun prélèvement n'est attendu. */
export function scheduleOf(
  subscription: Subscription,
): (BillingSchedule & { next: IsoDate }) | null {
  const { status, nextPaymentDate, anchorDate } = subscription;
  if (status !== 'ACTIVE' && status !== 'UPCOMING') return null;
  if (!nextPaymentDate) return null;
  return {
    interval: intervalOf(subscription),
    anchor: toIsoDate(anchorDate ?? nextPaymentDate),
    next: toIsoDate(nextPaymentDate),
  };
}

export const toPaymentDto = (payment: SubscriptionPayment): PaymentDto => ({
  id: payment.id,
  amount: formatAmount(payment.amount),
  currency: payment.currency,
  paidOn: toIsoDate(payment.paidOn),
});

export function toSubscriptionDto(subscription: Subscription, today: IsoDate): SubscriptionDto {
  const interval = intervalOf(subscription);
  const next = scheduleOf(subscription)?.next;
  return {
    id: subscription.id,
    name: subscription.name,
    category: subscription.category,
    price: formatAmount(subscription.price),
    currency: subscription.currency,
    intervalUnit: subscription.intervalUnit,
    intervalCount: subscription.intervalCount,
    monthlyCost: formatAmount(monthlyCost(subscription.price, interval)),
    annualCost: formatAmount(annualCost(subscription.price, interval)),
    status: subscription.status,
    usage: subscription.usage,
    isDue: !subscription.archivedAt && next !== undefined && next <= today,
    nextPaymentDate: optionalIsoDate(subscription.nextPaymentDate),
    startDate: optionalIsoDate(subscription.startDate),
    cancellationConfirmedOn: optionalIsoDate(subscription.cancellationConfirmedOn),
    endDate: optionalIsoDate(subscription.endDate),
    paymentMethod: subscription.paymentMethod,
    paymentLabel: subscription.paymentLabel,
    url: subscription.url,
    notes: subscription.notes,
    archived: subscription.archivedAt !== null,
  };
}
