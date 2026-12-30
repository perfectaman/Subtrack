import { api } from './api';
import type { ReportedCategory } from './budget';
import { formatDate, formatNumber } from './format';

export const TIERS = [1, 3, 6, 9, 12];

export const ASSET_KINDS = { CHEQUING: 'Compte chèques', SAVINGS: 'Compte d’épargne', CASH: 'Argent comptant', OTHER: 'Autre' };

/** Estimation de l'autonomie dans un scénario. Tous les montants sont en dollars canadiens. */
export interface Autonomy {
  scenario: 'ESSENTIAL' | 'CURRENT' | 'REDUCED';
  status: 'LIMITED' | 'COVERED' | 'UNKNOWN';
  expenses: string;
  need: string;
  obligations: string;
  days: number | null;
  months: number | null;
  depletedOn: string | null;
}

export interface ExpenseLine {
  kind: 'expense' | 'subscription' | 'limit' | 'card';
  id: string;
  name: string;
  category: ReportedCategory;
  nature: 'FIXED' | 'VARIABLE';
  monthly: string;
  essential: boolean;
  daysGained: number | null;
}

export interface LiquidAsset {
  id: string;
  name: string;
  kind: keyof typeof ASSET_KINDS;
  amount: string;
  asOf: string;
}

export interface EmergencyTier {
  months: number;
  target: string;
  remaining: string;
  percent: number;
  recommendedMonthly: string | null;
  estimatedOn: string | null;
}

export interface Safety {
  scenarios: Autonomy[];
  lines: ExpenseLine[];
  essentialMonthly: string;
  obligations: { name: string; amount: string; date: string; essential: boolean }[];
  liquidity: {
    account: string | null;
    accountAsOf: string | null;
    assets: LiquidAsset[];
    goals: { id: string; name: string; isEmergency: boolean; amount: string; liquid: boolean }[];
    total: string | null;
  };
  incomes: { id: string; name: string; monthly: string; continues: boolean }[];
  emergencyFund: {
    saved: string;
    coveredMonths: number | null;
    goalCount: number;
    goalTarget: string | null;
    plannedMonthly: string | null;
    targetMonths: number;
    tiers: EmergencyTier[];
  };
  variableReduction: number;
  notApplicable: ReportedCategory[];
  missing: ReportedCategory[];
  cardDebt: string;
  hasOtherCurrencies: boolean;
}

export interface SafetySummary {
  autonomy: Autonomy;
  emergencyMonths: number | null;
  emergencyTarget: number;
  missingCount: number;
}

export const safetyQuery = {
  queryKey: ['safety'],
  queryFn: () => api<Safety>('/safety'),
};

export interface Hypothesis {
  cash: string;
  monthly: string;
  reduction: number;
}

export const safetySimulationQuery = ({ cash, monthly, reduction }: Hypothesis) => ({
  queryKey: ['safety', 'simulation', cash, monthly, reduction],
  queryFn: () => api<Autonomy[]>(`/safety/simulation?${new URLSearchParams({ cash, monthly, reduction: String(reduction) })}`),
});

export const formatDays = (days: number) => `${formatNumber(days)} ${Math.abs(days) >= 2 ? 'jours' : 'jour'}`;
export const formatMonths = (months: number) => `${formatNumber(months)} mois`;

/** Résultat et explication courte d'un scénario. */
export function autonomyText({ status, days, months, depletedOn }: Autonomy): { value: string; note: string } {
  if (status === 'COVERED') return { value: 'Sans limite', note: 'Vos revenus maintenus couvrent ces dépenses' };
  if (status === 'UNKNOWN' || days === null || months === null) return { value: '—', note: 'Il manque des montants pour calculer' };
  if (days === 0) return { value: formatDays(0), note: 'Rien de disponible une fois les factures en attente payées' };
  return {
    value: formatDays(days),
    note: `Environ ${formatMonths(months)}${depletedOn ? `, jusqu’au ${formatDate(depletedOn)}` : ''}`,
  };
}
