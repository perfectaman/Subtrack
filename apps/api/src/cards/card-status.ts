import { toIsoDate } from '../common/dates.js';
import type { DueSchedule } from '../common/recurrence.js';
import { Prisma, type CreditCard } from '../generated/prisma/client.js';

type Decimal = Prisma.Decimal;

export const UTILIZATION_LEVELS = ['LOW', 'MODERATE', 'HIGH', 'NEAR_LIMIT'] as const;
export type UtilizationLevel = (typeof UTILIZATION_LEVELS)[number];

export interface CardWithBalance {
  card: CreditCard;
  /** Solde estimé du jour. */
  balance: Decimal;
}

/** Paiement minimum, jamais plus que le solde. */
export const minimumDue = ({ card, balance }: CardWithBalance): Decimal =>
  Prisma.Decimal.max(0, Prisma.Decimal.min(card.minimumPayment, balance));

export const dueCardSchedule = ({ dueAnchor, nextDueDate }: CreditCard): DueSchedule => ({
  interval: { unit: 'MONTH', count: 1 },
  anchor: toIsoDate(dueAnchor),
  next: toIsoDate(nextDueDate),
});

/** Paiement mensuel prévu, jamais sous le minimum. Null : tout le solde. */
export function plannedPayment({ paymentMode, minimumPayment, fixedPayment }: CreditCard): Decimal | null {
  if (paymentMode === 'FULL') return null;
  return paymentMode === 'FIXED' ? Prisma.Decimal.max(minimumPayment, fixedPayment ?? 0) : minimumPayment;
}

/** Part de la limite utilisée, en pourcentage. Un solde créditeur n'utilise rien. */
export const utilization = (balance: Decimal, limit: Decimal): Decimal =>
  limit.isZero() ? new Prisma.Decimal(0) : Prisma.Decimal.max(0, balance).div(limit).mul(100);

/** L'ACFC conseille de rester sous 30 %. Les autres seuils sont des repères de SubTrack. */
export function utilizationLevel(percent: Decimal): UtilizationLevel {
  if (percent.lt(30)) return 'LOW';
  if (percent.lt(60)) return 'MODERATE';
  return percent.lt(90) ? 'HIGH' : 'NEAR_LIMIT';
}
