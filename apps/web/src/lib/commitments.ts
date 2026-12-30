import { api } from './api';
import type { BudgetCategory, Projection, ReportedCategory } from './budget';
import type { Money } from './format';
import type { IntervalUnit } from './recurrence';

export interface Commitment extends Money {
  id: string;
  name: string;
  category: ReportedCategory;
  plannedOn: string;
  intervalUnit: IntervalUnit | null;
  intervalCount: number | null;
  decided: boolean;
  isDue: boolean;
  description: string | null;
}

export interface Decision {
  kind: 'subscription' | 'expense' | 'commitment';
  id: string;
}

export interface Simulation {
  before: Projection;
  after: Projection;
  cost: string;
  coveredByLimits: string;
  limitsExceeded: BudgetCategory[];
  plannedSavings: string;
  hasIncome: boolean;
  excludedCount: number;
}

export const commitmentsQuery = {
  queryKey: ['commitments'],
  queryFn: () => api<Commitment[]>('/commitments'),
};

export const simulationQuery = (ids: string[]) => ({
  queryKey: ['simulation', { ids }],
  queryFn: () => api<Simulation>(`/commitments/simulation?ids=${ids.join(',')}`),
});
