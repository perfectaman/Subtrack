import { addDays, addMonths, daysBetween, type IsoDate } from './dates.js';
import { Prisma } from '../generated/prisma/client.js';
import type { IntervalUnit } from '../generated/prisma/enums.js';

export interface RecurrenceInterval {
  unit: IntervalUnit;
  count: number;
}

export interface Schedule {
  interval: RecurrenceInterval;
  anchor: IsoDate;
}

export interface DueSchedule extends Schedule {
  /** Prochaine échéance non confirmée. Peut être passée. */
  next: IsoDate;
}

/** Conventions budgétaires usuelles : 52 semaines et 365 jours par an. */
const UNITS_PER_YEAR: Record<IntervalUnit, number> = { DAY: 365, WEEK: 52, MONTH: 12, YEAR: 1 };

export const annualAmount = (price: Prisma.Decimal, { unit, count }: RecurrenceInterval) =>
  price.mul(UNITS_PER_YEAR[unit]).div(count);

export const monthlyAmount = (price: Prisma.Decimal, interval: RecurrenceInterval) =>
  annualAmount(price, interval).div(12);

const monthIndex = (date: IsoDate) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));

/**
 * Première échéance strictement postérieure à `after`.
 * Toujours calculée depuis l'ancre, sinon une échéance du 31 deviendrait une
 * échéance du 28 après le premier mois de février.
 */
export function nextOccurrence({ interval, anchor }: Schedule, after: IsoDate): IsoDate {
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

/** Dépense prévue une seule fois. */
export interface OneOff {
  interval: null;
  next: IsoDate;
}

/** Échéances de `first` à `until` inclus. */
export function occurrences(schedule: Schedule, first: IsoDate, until: IsoDate): IsoDate[] {
  const dates: IsoDate[] = [];
  for (let date = first; date <= until; date = nextOccurrence(schedule, date)) dates.push(date);
  return dates;
}

/** Échéances non confirmées jusqu'à `until` inclus, y compris celles qui sont passées. */
export function datesUntil(schedule: DueSchedule | OneOff, until: IsoDate): IsoDate[] {
  if (schedule.interval) return occurrences(schedule, schedule.next, until);
  return schedule.next <= until ? [schedule.next] : [];
}

/**
 * Ancre à conserver lors d'une modification : on ne la déplace que si la date ou la
 * fréquence change, sinon un simple changement de nom ferait perdre le jour 31.
 */
export function resolveAnchor(
  current: { nextDate: Date | null; anchorDate: Date | null; intervalUnit: IntervalUnit; intervalCount: number },
  updated: { nextDate: Date | null; intervalUnit: IntervalUnit; intervalCount: number },
): Date | null {
  const unchanged =
    current.nextDate?.getTime() === updated.nextDate?.getTime() &&
    current.intervalUnit === updated.intervalUnit &&
    current.intervalCount === updated.intervalCount;
  return unchanged ? current.anchorDate : updated.nextDate;
}
