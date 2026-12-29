import { api } from './api';
import type { ReportedCategory } from './budget';
import type { DueItem } from './dashboard';
import type { USAGES } from './subscriptions';

export interface Analysis {
  history: { month: string; received: string; spent: string }[];
  subscriptions: { id: string; name: string; usage: keyof typeof USAGES; monthly: string; annual: string }[];
  rising: { category: ReportedCategory; lastMonth: string; average: string }[] | null;
  irregularBills: { kind: DueItem['kind']; id: string; name: string; date: string; total: string }[];
  monthlySetAside: string;
}

export const analysisQuery = {
  queryKey: ['analysis'],
  queryFn: () => api<Analysis>('/analysis'),
};
