import { addDays, addMonths, daysBetween, endOfMonth, monthOf, startOfMonth, type IsoDate, type MonthRange } from '../common/dates.js';
import { CurrencyTotals, formatAmount, PRIMARY_CURRENCY } from '../common/money.js';
import { datesUntil, nextOccurrence, type DueSchedule, type OneOff } from '../common/recurrence.js';
import { Prisma } from '../generated/prisma/client.js';
import type { ReportedExpenseCategory } from '../generated/prisma/enums.js';

type Decimal = Prisma.Decimal;
const zero = () => new Prisma.Decimal(0);

export const FORECAST_MONTHS = 12;

export const PLANNED_KINDS = ['subscription', 'expense', 'income', 'commitment'] as const;
export type PlannedKind = (typeof PLANNED_KINDS)[number];

/** Tout ce qui peut attendre une confirmation. */
export const DUE_KINDS = [...PLANNED_KINDS, 'card'] as const;
export type DueKind = (typeof DUE_KINDS)[number];

export interface PlannedItem {
  kind: PlannedKind;
  id: string;
  name: string;
  currency: string;
  amount: Decimal;
  /** Seul le montant brut du revenu est connu : exclu de tous les totaux nets. */
  isGross: boolean;
  /** Absente pour un revenu. */
  category: ReportedExpenseCategory | null;
  schedule: DueSchedule | OneOff;
}

export type AmountByCategory = ReadonlyMap<ReportedExpenseCategory, Decimal>;

/** Versements prévus vers un objectif d'épargne, en dollars canadiens. */
export interface PlannedSaving {
  /** Ce qui manque pour atteindre l'objectif. */
  remaining: Decimal;
  monthly: Decimal;
  /** Déjà versé ce mois-ci, retraits déduits. */
  savedThisMonth: Decimal;
}

/** Carte de crédit à rembourser, en dollars canadiens. */
export interface PlannedCard {
  id: string;
  name: string;
  /** Solde dû aujourd'hui. */
  balance: Decimal;
  /** Paiement prévu à chaque échéance, ou null si le solde est payé en entier. */
  payment: Decimal | null;
  schedule: DueSchedule;
}

export interface Plan {
  items: PlannedItem[];
  savings: PlannedSaving[];
  cards: PlannedCard[];
  /** Limites mensuelles en dollars canadiens. */
  limits: AmountByCategory;
}

/** Montants réels du mois en cours, en dollars canadiens. */
export interface Actuals {
  received: Decimal;
  spent: Decimal;
  spentByCategory: AmountByCategory;
}

export interface MonthOutlook {
  income: CurrencyTotals;
  scheduled: CurrencyTotals;
  scheduledByCategory: AmountByCategory;
  /** Dépenses estimées d'après les limites de budget, au-delà des échéances, en dollars canadiens. */
  reserved: Decimal;
}

/**
 * Ce qui reste prévu dans un mois. Une limite de budget compte comme une dépense prévue :
 * sans cela, l'épicerie ou l'essence seraient absentes des prévisions. Le mois en cours ne
 * compte que les jours restants : le 29, une limite intacte ne sera pas dépensée en entier.
 */
export function monthOutlook(
  { items, limits }: Plan,
  month: MonthRange,
  today: IsoDate,
  spentByCategory: AmountByCategory = new Map(),
): MonthOutlook {
  const income = new CurrencyTotals();
  const scheduled = new CurrencyTotals();
  const scheduledByCategory = new Map<ReportedExpenseCategory, Decimal>();
  for (const { schedule, amount, currency, category, isGross } of items) {
    if (isGross) continue;
    const count = datesUntil(schedule, month.end).filter((date) => date >= month.start).length;
    const total = amount.mul(count);
    (category ? scheduled : income).add(currency, total);
    if (category && currency === PRIMARY_CURRENCY) {
      scheduledByCategory.set(category, (scheduledByCategory.get(category) ?? zero()).add(total));
    }
  }

  let reserved = zero();
  const days = daysBetween(month.start, month.end) + 1;
  const daysLeft = Math.min(days, daysBetween(today, month.end) + 1);
  if (daysLeft > 0) {
    for (const [category, limit] of limits) {
      const left = limit.sub(spentByCategory.get(category) ?? 0).sub(scheduledByCategory.get(category) ?? 0);
      const pace = limit.mul(daysLeft).div(days).toDecimalPlaces(2);
      if (left.isPositive()) reserved = reserved.add(Prisma.Decimal.min(left, pace));
    }
  }
  return { income, scheduled, scheduledByCategory, reserved };
}

/**
 * Paiements prévus jusqu'à `until`, tant qu'il reste un solde. Une échéance passée n'en fait
 * qu'une avec les précédentes : un seul paiement suffit à régulariser la carte.
 */
export function cardPayments({ balance, payment, schedule }: PlannedCard, today: IsoDate, until: IsoDate) {
  const payments: { date: IsoDate; amount: Decimal }[] = [];
  let left = balance;
  let date = schedule.next;
  while (date <= until && left.gt(0)) {
    const amount = payment ? Prisma.Decimal.min(left, payment) : left;
    if (amount.isZero()) break;
    payments.push({ date, amount });
    left = left.sub(amount);
    date = nextOccurrence(schedule, date < today ? today : date);
  }
  return payments;
}

/** Même calcul, regroupé par date de sortie du compte : ce qui est en retard part aujourd'hui. */
function cardOutflows({ cards }: Plan, today: IsoDate): { date: IsoDate; amount: Decimal }[] {
  const until = endOfMonth(addMonths(startOfMonth(today), FORECAST_MONTHS));
  return cards.flatMap((card) =>
    cardPayments(card, today, until).map(({ date, amount }) => ({ date: date < today ? today : date, amount })),
  );
}

/** Versements des prochains mois, mois en cours compris, jusqu'à ce que l'objectif soit atteint. */
export function contributions({ remaining, monthly, savedThisMonth }: PlannedSaving, count: number): Decimal[] {
  let left = Prisma.Decimal.max(0, remaining);
  return Array.from({ length: count }, (_, index) => {
    const due = index === 0 ? Prisma.Decimal.max(0, monthly.sub(Prisma.Decimal.max(0, savedThisMonth))) : monthly;
    const amount = Prisma.Decimal.min(left, due);
    left = left.sub(amount);
    return amount;
  });
}

/** Total versé chaque mois vers les objectifs qui ne sont pas encore atteints. */
export const plannedSavings = ({ savings }: Plan): Decimal =>
  Prisma.Decimal.sum(0, ...savings.filter(({ remaining }) => remaining.gt(0)).map(({ monthly }) => monthly));

function savingsByMonth({ savings }: Plan): Decimal[] {
  const schedules = savings.map((saving) => contributions(saving, FORECAST_MONTHS + 1));
  return Array.from({ length: FORECAST_MONTHS + 1 }, (_, index) =>
    Prisma.Decimal.sum(0, ...schedules.map((amounts) => amounts[index] ?? 0)),
  );
}

export interface ProjectedMonth {
  month: string;
  income: Decimal;
  spending: Decimal;
  /** Revenus moins dépenses, avant épargne. */
  net: Decimal;
  /** Paiements de cartes de crédit encore prévus. Ils règlent des achats déjà comptés comme dépenses. */
  cardPayments: Decimal;
  /** Versements encore prévus vers l'épargne. */
  savings: Decimal;
  endBalance: Decimal | null;
}

export interface Projection {
  /** Mois en cours (réel et prévu), puis douze mois complets. */
  months: ProjectedMonth[];
  /** Moyenne mensuelle des revenus moins les dépenses et les paiements de cartes, sur les douze mois complets. */
  savingsCapacity: Decimal;
  /** Solde quotidien le plus bas de la période, si le solde du jour est connu. */
  lowest: { date: IsoDate; amount: Decimal } | null;
}

export function project(plan: Plan, today: IsoDate, actuals: Actuals, balance: Decimal | null): Projection {
  const start = startOfMonth(today);
  const savings = savingsByMonth(plan);
  const outflows = cardOutflows(plan, today);
  let running = balance;
  const months = Array.from({ length: FORECAST_MONTHS + 1 }, (_, index): ProjectedMonth => {
    const current = index === 0;
    const range = monthOf(addMonths(start, index));
    const outlook = monthOutlook(plan, range, today, current ? actuals.spentByCategory : undefined);
    const income = outlook.income.get(PRIMARY_CURRENCY);
    const spending = outlook.scheduled.get(PRIMARY_CURRENCY).add(outlook.reserved);
    // Le solde du jour tient déjà compte de ce qui a été reçu et dépensé.
    const saved = savings[index] ?? zero();
    const paid = Prisma.Decimal.sum(0, ...outflows.filter(({ date }) => date >= range.start && date <= range.end).map(({ amount }) => amount));
    running = running && running.add(income).sub(spending).sub(paid).sub(saved);
    const total = {
      income: current ? income.add(actuals.received) : income,
      spending: current ? spending.add(actuals.spent) : spending,
    };
    return { month: range.start.slice(0, 7), ...total, net: total.income.sub(total.spending), cardPayments: paid, savings: saved, endBalance: running };
  });

  return {
    months,
    savingsCapacity: Prisma.Decimal.sum(...months.slice(1).map(({ net, cardPayments: paid }) => net.sub(paid))).div(FORECAST_MONTHS),
    lowest: balance && lowestBalance(plan, savings, outflows, today, actuals, balance),
  };
}

/**
 * Suit le solde jour par jour. Le même jour, les sorties passent avant les rentrées, et le
 * reste des limites et l'épargne partent en fin de mois.
 */
function lowestBalance(
  plan: Plan,
  savings: Decimal[],
  outflows: { date: IsoDate; amount: Decimal }[],
  today: IsoDate,
  actuals: Actuals,
  balance: Decimal,
) {
  const start = startOfMonth(today);
  const end = endOfMonth(addMonths(start, FORECAST_MONTHS));
  const days = new Map<IsoDate, { out: Decimal; in: Decimal }>();
  const move = (date: IsoDate, direction: 'out' | 'in', amount: Decimal) => {
    const day = days.get(date) ?? { out: zero(), in: zero() };
    day[direction] = day[direction].add(amount);
    days.set(date, day);
  };

  for (const { schedule, amount, currency, category, isGross } of plan.items) {
    if (isGross || currency !== PRIMARY_CURRENCY) continue;
    for (const date of datesUntil(schedule, end)) {
      if (date >= start) move(date < today ? today : date, category ? 'out' : 'in', amount);
    }
  }
  for (const { date, amount } of outflows) move(date, 'out', amount);
  for (let index = 0; index <= FORECAST_MONTHS; index++) {
    const range = monthOf(addMonths(start, index));
    const spent = index === 0 ? actuals.spentByCategory : undefined;
    move(range.end, 'out', monthOutlook(plan, range, today, spent).reserved.add(savings[index] ?? 0));
  }

  let running = balance;
  let lowest = { date: today, amount: balance };
  for (const [date, day] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    running = running.sub(day.out);
    if (running.lt(lowest.amount)) lowest = { date, amount: running };
    running = running.add(day.in);
  }
  return lowest;
}

/** Première date utile d'une hypothèse : une date passée est ramenée à aujourd'hui. */
export function fromToday(schedule: DueSchedule | OneOff, today: IsoDate): DueSchedule | OneOff {
  if (schedule.next >= today) return schedule;
  if (!schedule.interval) return { interval: null, next: today };
  return { ...schedule, next: nextOccurrence(schedule, addDays(today, -1)) };
}

export const projectionToJson = ({ months, savingsCapacity, lowest }: Projection) => ({
  months: months.map(({ month, income, spending, net, cardPayments: paid, savings, endBalance }) => ({
    month,
    income: formatAmount(income),
    spending: formatAmount(spending),
    net: formatAmount(net),
    cardPayments: formatAmount(paid),
    savings: formatAmount(savings),
    endBalance: endBalance && formatAmount(endBalance),
  })),
  savingsCapacity: formatAmount(savingsCapacity),
  lowest: lowest && { date: lowest.date, amount: formatAmount(lowest.amount) },
});
