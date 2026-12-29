import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { Money } from './format';

export const CATEGORIES = {
  VIDEO: 'Vidéo',
  MUSIC: 'Musique',
  CLOUD_STORAGE: 'Stockage en ligne',
  PRODUCTIVITY: 'Bureautique',
  MOBILE_APP: 'Applications mobiles',
  SOFTWARE: 'Logiciels',
  GAMING: 'Jeux vidéo',
  PHONE: 'Téléphone',
  INTERNET: 'Internet',
  NEWS: 'Presse',
  FITNESS: 'Sport',
  OTHER: 'Autre',
} as const;

export const STATUSES = {
  ACTIVE: 'Actif',
  UPCOMING: 'À venir',
  PAUSED: 'Suspendu',
  CANCELLED: 'Annulé',
} as const;

export const USAGES = {
  UNSPECIFIED: 'Non précisé',
  USED: 'Utilisé',
  RARELY_USED: 'Rarement utilisé',
  UNUSED: 'Inutilisé ou oublié',
} as const;

export const PAYMENT_METHODS = {
  CREDIT_CARD: 'Carte de crédit',
  DEBIT_CARD: 'Carte de débit',
  BANK_DEBIT: 'Prélèvement bancaire',
  PAYPAL: 'PayPal',
  APP_STORE: "Boutique d'applications",
  GIFT_CARD: 'Carte-cadeau',
  OTHER: 'Autre',
} as const;

export const INTERVAL_UNITS = { DAY: 'jours', WEEK: 'semaines', MONTH: 'mois', YEAR: 'ans' } as const;
export const CURRENCIES = ['CAD', 'USD', 'EUR', 'GBP'] as const;

type IntervalUnit = keyof typeof INTERVAL_UNITS;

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

export interface Subscription {
  id: string;
  name: string;
  category: keyof typeof CATEGORIES;
  price: string;
  currency: string;
  intervalUnit: IntervalUnit;
  intervalCount: number;
  monthlyCost: string;
  annualCost: string;
  status: keyof typeof STATUSES;
  usage: keyof typeof USAGES;
  isDue: boolean;
  nextPaymentDate: string | null;
  startDate: string | null;
  cancellationConfirmedOn: string | null;
  endDate: string | null;
  paymentMethod: keyof typeof PAYMENT_METHODS | null;
  paymentLabel: string | null;
  url: string | null;
  notes: string | null;
  archived: boolean;
}

export interface Payment extends Money {
  id: string;
  paidOn: string;
}

export interface SubscriptionDetails extends Subscription {
  payments: Payment[];
}

export interface DuePayment extends Money {
  subscriptionId: string;
  name: string;
  date: string;
}

export interface DashboardData {
  today: string;
  activeCount: number;
  upcomingCount: number;
  unusedCount: number;
  monthlyCost: Money[];
  annualCost: Money[];
  unusedMonthlyCost: Money[];
  byCategory: { category: keyof typeof CATEGORIES; monthly: Money[] }[];
  paidThisMonth: Money[];
  expectedThisMonth: Money[];
  toConfirm: DuePayment[];
  next30Days: DuePayment[];
  forecast: { month: string; total: Money[] }[];
}

export const dashboardQuery = {
  queryKey: ['dashboard'],
  queryFn: () => api<DashboardData>('/dashboard'),
};

export const subscriptionsQuery = (archived: boolean) => ({
  queryKey: ['subscriptions', { archived }],
  queryFn: () => api<Subscription[]>(`/subscriptions?archived=${archived}`),
});

export const subscriptionQuery = (id: string) => ({
  queryKey: ['subscriptions', id],
  queryFn: () => api<SubscriptionDetails>(`/subscriptions/${id}`),
});

/**
 * Modifie des abonnements, puis actualise tout ce qui en dépend.
 * `deletedId` évite de redemander à l'API un abonnement qui vient d'être supprimé.
 */
export function useSubscriptionMutation<Input = void, Output = void>(
  mutationFn: (input: Input) => Promise<Output>,
  onDone?: (output: Output) => void,
  deletedId?: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (output) => {
      onDone?.(output);
      return Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['subscriptions'],
          predicate: ({ queryKey }) => !deletedId || queryKey[1] !== deletedId,
        }),
        queryClient.invalidateQueries({ queryKey: dashboardQuery.queryKey }),
      ]);
    },
  });
}
