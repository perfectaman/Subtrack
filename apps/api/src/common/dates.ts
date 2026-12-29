/** Date civile au format AAAA-MM-JJ. Ces chaînes se comparent directement avec < et >. */
export type IsoDate = string;

const DAY_MS = 86_400_000;

/** Les colonnes DATE de PostgreSQL sont lues comme minuit UTC. */
export const toIsoDate = (date: Date): IsoDate => date.toISOString().slice(0, 10);
export const fromIsoDate = (date: IsoDate): Date => new Date(`${date}T00:00:00.000Z`);
export const optionalIsoDate = (date: Date | null) => (date ? toIsoDate(date) : null);
export const optionalDate = (date: IsoDate | null | undefined) => (date ? fromIsoDate(date) : null);

export const addDays = (date: IsoDate, days: number): IsoDate =>
  toIsoDate(new Date(fromIsoDate(date).getTime() + days * DAY_MS));

export const daysBetween = (from: IsoDate, to: IsoDate): number =>
  (fromIsoDate(to).getTime() - fromIsoDate(from).getTime()) / DAY_MS;

/** Ajoute des mois en se limitant au dernier jour du mois : 31 janvier + 1 mois = 28 février. */
export function addMonths(date: IsoDate, months: number): IsoDate {
  const source = fromIsoDate(date);
  const year = source.getUTCFullYear();
  const month = source.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return toIsoDate(new Date(Date.UTC(year, month, Math.min(source.getUTCDate(), lastDay))));
}

export const startOfMonth = (date: IsoDate): IsoDate => `${date.slice(0, 7)}-01`;
export const endOfMonth = (date: IsoDate): IsoDate => addDays(addMonths(startOfMonth(date), 1), -1);

/** Date du jour dans le fuseau configuré, et non dans celui du serveur. */
export function todayIn(timezone: string, now = new Date()): IsoDate {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export interface MonthRange {
  start: IsoDate;
  end: IsoDate;
}

export const monthOf = (date: IsoDate): MonthRange => ({ start: startOfMonth(date), end: endOfMonth(date) });

/** Filtre Prisma pour une colonne DATE comprise dans le mois. */
export const withinMonth = ({ start, end }: MonthRange) => ({ gte: fromIsoDate(start), lte: fromIsoDate(end) });
