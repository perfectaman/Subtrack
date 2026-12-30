import { api } from './api';
import type { Money } from './format';
import type { PaymentMethod, RecurringItem } from './recurrence';

export const EXPENSE_CATEGORIES = {
  RENT: 'Loyer',
  ELECTRICITY: 'Électricité',
  INTERNET: 'Internet',
  PHONE: 'Téléphone',
  INSURANCE: 'Assurances',
  GROCERIES: 'Alimentation',
  TRANSPORT: 'Transport',
  FUEL: 'Essence',
  CAR: 'Automobile',
  HEALTH: 'Santé',
  FAMILY: 'Enfants et famille',
  LEISURE: 'Loisirs',
  DEBT: 'Dettes',
  OTHER: 'Dépenses diverses',
} as const;

/** Les abonnements s'ajoutent d'eux-mêmes : cette catégorie n'est pas proposée à la saisie d'une dépense. */
export const REPORTED_CATEGORIES = { ...EXPENSE_CATEGORIES, SUBSCRIPTIONS: 'Abonnements' } as const;

export const EXPENSE_NATURES = { FIXED: 'Fixe', VARIABLE: 'Variable' } as const;

interface ExpenseBase extends Money {
  name: string;
  nature: keyof typeof EXPENSE_NATURES;
  paymentMethod: PaymentMethod | null;
  paymentLabel: string | null;
  cardId: string | null;
  notes: string | null;
}

export interface RecurringExpense extends RecurringItem, ExpenseBase {
  name: string;
  currency: string;
  notes: string | null;
  category: keyof typeof EXPENSE_CATEGORIES;
  monthlyAmount: string;
}

export interface Expense extends ExpenseBase {
  id: string;
  category: keyof typeof REPORTED_CATEGORIES;
  spentOn: string;
  recurring: boolean;
  subscriptionId: string | null;
}

export interface ExpenseOverview {
  month: string;
  recurring: RecurringExpense[];
  expenses: Expense[];
  spent: Money[];
  expected: Money[];
  reserved: string;
  spentFixed: Money[];
  spentVariable: Money[];
  byCategory: { category: keyof typeof REPORTED_CATEGORIES; total: Money[] }[];
}

export const expensesQuery = (month: string) => ({
  queryKey: ['expenses', { month }],
  queryFn: () => api<ExpenseOverview>(`/expenses?month=${month}`),
});
