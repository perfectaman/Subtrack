import { api } from './api';
import type { Money } from './format';
import type { IntervalUnit, PaymentMethod } from './recurrence';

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
  paymentMethod: PaymentMethod | null;
  paymentLabel: string | null;
  cardId: string | null;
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

export const subscriptionsQuery = (archived: boolean) => ({
  queryKey: ['subscriptions', { archived }],
  queryFn: () => api<Subscription[]>(`/subscriptions?archived=${archived}`),
});

export const subscriptionQuery = (id: string) => ({
  queryKey: ['subscriptions', id],
  queryFn: () => api<SubscriptionDetails>(`/subscriptions/${id}`),
});
