import { api } from './api';
import type { Money } from './format';
import type { CATEGORIES } from './subscriptions';

export interface DueItem extends Money {
  kind: 'subscription' | 'expense' | 'income';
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
    balance: Money[];
    projectedBalance: Money[];
  };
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
