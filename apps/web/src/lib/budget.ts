import { api } from './api';
import type { REPORTED_CATEGORIES } from './expenses';

export type ReportedCategory = keyof typeof REPORTED_CATEGORIES;

/** Tous les montants du budget et des prévisions sont en dollars canadiens. */
export interface BudgetCategory {
  category: ReportedCategory;
  limit: string | null;
  spent: string;
  scheduled: string;
  remaining: string | null;
  status: 'OK' | 'AT_RISK' | 'OVER';
}

export interface BudgetOverview {
  month: string;
  categories: BudgetCategory[];
  hasOtherCurrencies: boolean;
}

export interface ProjectedMonth {
  month: string;
  income: string;
  spending: string;
  net: string;
  endBalance: string | null;
}

export interface Projection {
  months: ProjectedMonth[];
  savingsCapacity: string;
  lowest: { date: string; amount: string } | null;
}

export interface Forecast extends Projection {
  balance: { recorded: string; asOf: string; estimated: string } | null;
  hasIncome: boolean;
  unconfirmedCount: number;
  hasOtherCurrencies: boolean;
}

export const budgetQuery = (month: string) => ({
  queryKey: ['budget', { month }],
  queryFn: () => api<BudgetOverview>(`/budget?month=${month}`),
});

export const forecastQuery = {
  queryKey: ['forecast'],
  queryFn: () => api<Forecast>('/budget/forecast'),
};
