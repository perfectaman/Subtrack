import { addDays, addMonths, endOfMonth, startOfMonth, type IsoDate } from '../common/dates.js';
import { Prisma } from '../generated/prisma/client.js';
import type { ExpenseNature, IncomeType, ReportedExpenseCategory, SubscriptionCategory } from '../generated/prisma/enums.js';

type Decimal = Prisma.Decimal;
const sum = (amounts: Decimal[]) => Prisma.Decimal.sum(0, ...amounts);

/** Durée moyenne d'un mois : 365,25 / 12. */
export const DAYS_PER_MONTH = 30.4375;
/** Au-delà d'un siècle, une date d'épuisement n'a plus de sens. */
const MAX_DAYS = 36_500;

export const EMERGENCY_TIERS = [1, 3, 6, 9, 12] as const;
const CATCH_UP_MONTHS = 12;

const ESSENTIAL_CATEGORIES: ReadonlySet<ReportedExpenseCategory> = new Set([
  'RENT', 'ELECTRICITY', 'INTERNET', 'PHONE', 'INSURANCE', 'GROCERIES', 'TRANSPORT', 'FUEL', 'CAR', 'HEALTH', 'DEBT',
]);
export const isEssentialCategory = (category: ReportedExpenseCategory) => ESSENTIAL_CATEGORIES.has(category);
export const isEssentialSubscription = (category: SubscriptionCategory) => category === 'PHONE' || category === 'INTERNET';
export const continuesWithoutJob = (type: IncomeType) => type === 'BENEFIT';

export const LINE_KINDS = ['expense', 'subscription', 'limit', 'card'] as const;
export type LineKind = (typeof LINE_KINDS)[number];

/** Dépense prévue, ramenée au mois. */
export interface ExpenseLine {
  kind: LineKind;
  id: string;
  name: string;
  category: ReportedExpenseCategory;
  nature: ExpenseNature;
  monthly: Decimal;
  essential: boolean;
}

/** Somme à payer une seule fois, en plus des dépenses mensuelles. */
export interface Obligation {
  name: string;
  amount: Decimal;
  date: IsoDate;
  essential: boolean;
}

export interface Situation {
  today: IsoDate;
  /** Null tant qu'aucune somme n'a été enregistrée. */
  liquid: Decimal | null;
  lines: ExpenseLine[];
  obligations: Obligation[];
  /** Revenus qui continuent sans salaire, par mois. */
  income: Decimal;
  /** Réduction des dépenses variables en mode économe, en pourcentage. */
  reduction: number;
}

export const SCENARIOS = ['ESSENTIAL', 'CURRENT', 'REDUCED'] as const;
export type Scenario = (typeof SCENARIOS)[number];

export const AUTONOMY_STATUSES = ['LIMITED', 'COVERED', 'UNKNOWN'] as const;
export type AutonomyStatus = (typeof AUTONOMY_STATUSES)[number];

export interface Autonomy {
  scenario: Scenario;
  /** COVERED : les revenus maintenus suffisent. UNKNOWN : aucune somme ou aucune dépense connue. */
  status: AutonomyStatus;
  expenses: Decimal;
  /** Dépenses moins revenus maintenus. */
  need: Decimal;
  obligations: Decimal;
  days: number | null;
  months: number | null;
  depletedOn: IsoDate | null;
}

export function autonomy({ today, liquid, lines, obligations, income, reduction }: Situation, scenario: Scenario): Autonomy {
  const everything = scenario === 'CURRENT';
  const kept = lines.filter(({ essential }) => everything || essential);
  const factor = scenario === 'REDUCED' ? new Prisma.Decimal(100 - reduction).div(100) : new Prisma.Decimal(1);
  const expenses = sum(kept.map(({ monthly, nature }) => (nature === 'VARIABLE' ? monthly.mul(factor) : monthly)));
  const due = sum(obligations.filter(({ essential }) => everything || essential).map(({ amount }) => amount));
  const need = Prisma.Decimal.max(0, expenses.sub(income));
  const base = { scenario, expenses, need, obligations: due, days: null, months: null, depletedOn: null };

  if (!liquid || expenses.lte(0)) return { ...base, status: 'UNKNOWN' };
  const available = liquid.sub(due);
  if (need.isZero() && available.gte(0)) return { ...base, status: 'COVERED' };
  // Les jours et les mois viennent du même calcul : ils ne peuvent pas se contredire.
  const months = need.isZero() ? new Prisma.Decimal(0) : Prisma.Decimal.max(0, available).div(need);
  const days = months.mul(DAYS_PER_MONTH).floor().toNumber();
  return {
    ...base,
    status: 'LIMITED',
    days,
    months: months.toDecimalPlaces(1, Prisma.Decimal.ROUND_DOWN).toNumber(),
    depletedOn: days > MAX_DAYS ? null : addDays(today, days),
  };
}

/** Jours gagnés au rythme actuel en supprimant une dépense. Null si le calcul n'a pas de fin. */
export function daysGained(situation: Situation, line: ExpenseLine): number | null {
  const before = autonomy(situation, 'CURRENT').days;
  const after = autonomy({ ...situation, lines: situation.lines.filter((other) => other !== line) }, 'CURRENT').days;
  return before === null || after === null ? null : after - before;
}

/** Catégories courantes : leur absence totale rendrait l'autonomie trop optimiste. */
const COMMON: { category: ReportedExpenseCategory; covers: ReportedExpenseCategory[] }[] = [
  { category: 'RENT', covers: ['RENT'] },
  { category: 'GROCERIES', covers: ['GROCERIES'] },
  { category: 'ELECTRICITY', covers: ['ELECTRICITY'] },
  { category: 'PHONE', covers: ['PHONE'] },
  { category: 'INTERNET', covers: ['INTERNET'] },
  { category: 'INSURANCE', covers: ['INSURANCE'] },
  { category: 'TRANSPORT', covers: ['TRANSPORT', 'FUEL', 'CAR'] },
];

export const missingCategories = (
  known: ReadonlySet<ReportedExpenseCategory>,
  notApplicable: readonly ReportedExpenseCategory[],
): ReportedExpenseCategory[] =>
  COMMON.filter(({ category, covers }) => !notApplicable.includes(category) && !covers.some((name) => known.has(name))).map(
    ({ category }) => category,
  );

export interface EmergencyTier {
  months: number;
  target: Decimal;
  remaining: Decimal;
  percent: number;
  /** Null si aucun revenu net n'est connu. Zéro si le budget ne laisse rien. */
  recommendedMonthly: Decimal | null;
  estimatedOn: IsoDate | null;
}

export interface FundRate {
  /** Ce que le budget permet d'épargner, autres versements prévus déduits. Null si inconnu. */
  capacity: Decimal | null;
  /** Versement déjà prévu vers le fonds. */
  planned: Decimal | null;
}

/** Un palier du fonds d'urgence, en mois de dépenses essentielles. */
export function emergencyTier(months: number, essentials: Decimal, saved: Decimal, { capacity, planned }: FundRate, today: IsoDate): EmergencyTier {
  const target = essentials.mul(months).toDecimalPlaces(2);
  const remaining = Prisma.Decimal.max(0, target.sub(saved));
  const inAYear = remaining.div(CATCH_UP_MONTHS).toDecimalPlaces(2, Prisma.Decimal.ROUND_UP);
  const recommendedMonthly =
    capacity && Prisma.Decimal.max(0, Prisma.Decimal.min(inAYear, capacity)).toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);
  const rate = planned ?? recommendedMonthly;
  const count = remaining.isZero() || !rate?.gt(0) ? null : remaining.div(rate).ceil().toNumber();
  return {
    months,
    target,
    remaining,
    percent: target.isZero() ? 0 : Prisma.Decimal.min(100, saved.div(target).mul(100).floor()).toNumber(),
    recommendedMonthly,
    estimatedOn: count === null || count > 600 ? null : endOfMonth(addMonths(startOfMonth(today), count)),
  };
}
