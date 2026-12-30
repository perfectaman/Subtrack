import { api } from './api';

export const PAYMENT_MODES = {
  FULL: 'Tout le solde',
  FIXED: 'Un montant fixe',
  MINIMUM: 'Le paiement minimum',
};

export type UtilizationLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'NEAR_LIMIT';

/** Tous les montants des cartes sont en dollars canadiens. */
export interface Card {
  id: string;
  bank: string;
  name: string;
  limit: string;
  balance: string;
  recordedBalance: string;
  asOf: string;
  available: string;
  utilization: number;
  level: UtilizationLevel;
  annualRate: string;
  monthlyInterest: string;
  minimumPayment: string;
  paymentMode: keyof typeof PAYMENT_MODES;
  fixedPayment: string | null;
  nextDueDate: string;
  nextPayment: string | null;
  isDue: boolean;
  statementDay: number | null;
  notes: string | null;
  closed: boolean;
}

export interface CardDetails extends Card {
  payments: { id: string; amount: string; paidOn: string }[];
  charges: { id: string; name: string; amount: string; date: string }[];
}

export interface CardTotals {
  limit: string;
  balance: string;
  available: string;
  utilization: number;
  level: UtilizationLevel;
  minimumPayments: string;
}

export interface CardOverview {
  cards: Card[];
  totals: CardTotals;
}

export const cardsQuery = {
  queryKey: ['cards'],
  queryFn: () => api<CardOverview>('/cards'),
};

export const cardQuery = (id: string) => ({
  queryKey: ['cards', id],
  queryFn: () => api<CardDetails>(`/cards/${id}`),
});

export const cardLabel = ({ bank, name }: Pick<Card, 'bank' | 'name'>) => `${bank} ${name}`;
