import type { BudgetCategory } from './budget';
import { api } from './api';
import type { Money } from './format';
import type { SavingsOverview } from './savings';
import type { CATEGORIES } from './subscriptions';

export interface DueItem extends Money {
  kind: 'subscription' | 'expense' | 'income' | 'commitment';
  id: string;
  name: string;
  date: string;
  isGross: boolean;
}

export interface DashboardData {
  today: string;
  isEmpty: boolean;
  month: {
    received: Money[];
    incomeExpected: Money[];
    spent: Money[];
    spendingExpected: Money[];
    /** Part des dépenses prévues qui vient des limites de budget. */
    reserved: string;
    balance: Money[];
    projectedBalance: Money[];
  };
  budget: {
    estimatedBalance: string | null;
    monthEndBalance: string | null;
    savingsCapacity: string | null;
    plannedSavings: string;
    alerts: BudgetCategory[];
  };
  savings: SavingsOverview;
  subscriptions: {
    activeCount: number;
    upcomingCount: number;
    unusedCount: number;
    monthlyCost: Money[];
    annualCost: Money[];
    unusedMonthlyCost: Money[];
    byCategory: { category: keyof typeof CATEGORIES; monthly: Money[] }[];
  };
  toConfirm: DueItem[];
  next30Days: DueItem[];
  forecast: { month: string; total: Money[] }[];
}

export const dashboardQuery = {
  queryKey: ['dashboard'],
  queryFn: () => api<DashboardData>('/dashboard'),
};
