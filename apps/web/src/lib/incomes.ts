import { api } from './api';
import type { Money } from './format';
import type { RecurringItem } from './recurrence';

export const INCOME_TYPES = {
  SALARY: 'Salaire',
  SECONDARY: 'Revenu secondaire',
  BENEFIT: 'Allocation',
  OCCASIONAL: 'Revenu occasionnel',
  OTHER: 'Autre',
} as const;

export const AMOUNT_KINDS = { NET: 'Net', GROSS: 'Brut' } as const;

type IncomeType = keyof typeof INCOME_TYPES;
type AmountKind = keyof typeof AMOUNT_KINDS;

export interface IncomeSource extends RecurringItem {
  type: IncomeType;
  payer: string | null;
  amount: string;
  amountKind: AmountKind;
  variableAmount: boolean;
  estimate: { amount: string; kind: AmountKind; basedOnReceipts: number };
}

export interface IncomeReceipt extends Money {
  id: string;
  sourceId: string | null;
  name: string;
  type: IncomeType;
  receivedOn: string;
  notes: string | null;
}

export interface IncomeOverview {
  month: string;
  sources: IncomeSource[];
  receipts: IncomeReceipt[];
  received: Money[];
  expected: Money[];
  monthlyNet: Money[];
  annualNet: Money[];
  grossOnlyCount: number;
}

export const incomesQuery = (month: string) => ({
  queryKey: ['incomes', { month }],
  queryFn: () => api<IncomeOverview>(`/incomes?month=${month}`),
});
