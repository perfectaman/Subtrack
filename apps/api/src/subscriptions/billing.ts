import { addDays, addMonths, daysBetween, type IsoDate } from '../common/dates.js';
import { Prisma } from '../generated/prisma/client.js';
import type { IntervalUnit } from '../generated/prisma/enums.js';

export interface BillingInterval {
  unit: IntervalUnit;
  count: number;
}

export interface BillingSchedule {
  interval: BillingInterval;
  anchor: IsoDate;
}

/** Conventions budgétaires usuelles : 52 semaines et 365 jours par an. */
const UNITS_PER_YEAR: Record<IntervalUnit, number> = { DAY: 365, WEEK: 52, MONTH: 12, YEAR: 1 };

export const annualCost = (price: Prisma.Decimal, { unit, count }: BillingInterval) =>
  price.mul(UNITS_PER_YEAR[unit]).div(count);

export const monthlyCost = (price: Prisma.Decimal, interval: BillingInterval) =>
  annualCost(price, interval).div(12);

const monthIndex = (date: IsoDate) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));

/**
 * Première échéance strictement postérieure à `after`.
 * Toujours calculée depuis l'ancre, sinon un prélèvement du 31 deviendrait un
 * prélèvement du 28 après le premier mois de février.
 */
export function nextOccurrence({ interval, anchor }: BillingSchedule, after: IsoDate): IsoDate {
  if (after < anchor) return anchor;
  const { unit, count } = interval;

  if (unit === 'DAY' || unit === 'WEEK') {
    const step = unit === 'WEEK' ? count * 7 : count;
    return addDays(anchor, (Math.floor(daysBetween(anchor, after) / step) + 1) * step);
  }

  const step = unit === 'YEAR' ? count * 12 : count;
  let n = Math.floor((monthIndex(after) - monthIndex(anchor)) / step);
  let date = addMonths(anchor, n * step);
  while (date <= after) date = addMonths(anchor, ++n * step);
  return date;
}

/** Échéances de `first` à `until` inclus. */
export function occurrences(schedule: BillingSchedule, first: IsoDate, until: IsoDate): IsoDate[] {
  const dates: IsoDate[] = [];
  for (let date = first; date <= until; date = nextOccurrence(schedule, date)) dates.push(date);
  return dates;
}
