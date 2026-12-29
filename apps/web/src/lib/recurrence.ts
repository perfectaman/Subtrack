/** Vocabulaire commun à tout ce qui revient à intervalle régulier. */

export const PAYMENT_METHODS = {
  CREDIT_CARD: 'Carte de crédit',
  DEBIT_CARD: 'Carte de débit',
  BANK_DEBIT: 'Prélèvement bancaire',
  PAYPAL: 'PayPal',
  APP_STORE: "Boutique d'applications",
  GIFT_CARD: 'Carte-cadeau',
  OTHER: 'Autre',
} as const;

export type PaymentMethod = keyof typeof PAYMENT_METHODS;

export const INTERVAL_UNITS = { DAY: 'jours', WEEK: 'semaines', MONTH: 'mois', YEAR: 'ans' } as const;
export const CURRENCIES = ['CAD', 'USD', 'EUR', 'GBP'] as const;

export type IntervalUnit = keyof typeof INTERVAL_UNITS;

export const FREQUENCIES: { label: string; unit: IntervalUnit; count: number }[] = [
  { label: 'Chaque semaine', unit: 'WEEK', count: 1 },
  { label: 'Toutes les 2 semaines', unit: 'WEEK', count: 2 },
  { label: 'Chaque mois', unit: 'MONTH', count: 1 },
  { label: 'Tous les 3 mois', unit: 'MONTH', count: 3 },
  { label: 'Tous les 6 mois', unit: 'MONTH', count: 6 },
  { label: 'Chaque année', unit: 'YEAR', count: 1 },
];

export function frequencyLabel(unit: IntervalUnit, count: number): string {
  const preset = FREQUENCIES.find((frequency) => frequency.unit === unit && frequency.count === count);
  if (preset) return preset.label;
  if (count === 1) return 'Chaque jour';
  return `${unit === 'WEEK' ? 'Toutes' : 'Tous'} les ${count} ${INTERVAL_UNITS[unit]}`;
}

export const RECURRING_STATUSES = { ACTIVE: 'En cours', PAUSED: 'Suspendu', ENDED: 'Terminé' } as const;

export interface Recurrence {
  intervalUnit: IntervalUnit;
  intervalCount: number;
}

export interface RecurringItem extends Recurrence {
  id: string;
  name: string;
  currency: string;
  status: keyof typeof RECURRING_STATUSES;
  nextDate: string | null;
  isDue: boolean;
  notes: string | null;
}
