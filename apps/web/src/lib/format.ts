export interface Money {
  currency: string;
  amount: string;
}

export function formatMoney({ amount, currency }: Money): string {
  return new Intl.NumberFormat('fr-CA', { style: 'currency', currency }).format(Number(amount));
}

/** Montant en dollars canadiens, la seule devise du budget et des prévisions. */
export const formatCad = (amount: string | number) => formatMoney({ amount: String(amount), currency: 'CAD' });

export const formatNumber = (value: number) => new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 1 }).format(value);

export const formatTotals = (totals: Money[]) => visibleTotals(totals).map(formatMoney).join(' et ');

/** « Encore prévu », en signalant ce qui est estimé d'après les limites de budget. */
export const expectedNote = (expected: Money[], reserved: string) =>
  `Encore prévu : ${formatTotals(expected)}${Number(reserved) ? `, dont ${formatCad(reserved)} estimés d’après vos limites` : ''}`;

/** Retire les devises à zéro, sauf s'il ne reste rien d'autre à afficher. */
export function visibleTotals(totals: Money[]): Money[] {
  const nonZero = totals.filter(({ amount }) => Number(amount) !== 0);
  return nonZero.length > 0 ? nonZero : totals.slice(0, 1);
}

/** Les dates de l'API sont des dates civiles : on les lit et les affiche en UTC. */
const parse = (date: string) => new Date(`${date}T00:00:00Z`);

export function formatDate(date: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }) {
  return new Intl.DateTimeFormat('fr-CA', { ...options, timeZone: 'UTC' }).format(parse(date));
}

export const formatShortDate = (date: string) => formatDate(date, { day: 'numeric', month: 'short' });

/** « janvier 2027 » pour « 2027-01 ». */
export const formatMonth = (month: string) => formatDate(`${month}-01`, { month: 'long', year: 'numeric' });

export function shiftMonth(month: string, offset: number): string {
  const date = parse(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

export function addDays(date: string, days: number): string {
  return new Date(parse(date).getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

export function relativeDay(date: string, today: string): string {
  const days = (parse(date).getTime() - parse(today).getTime()) / 86_400_000;
  return new Intl.RelativeTimeFormat('fr-CA', { numeric: 'auto' }).format(days, 'day');
}

/** Date du jour dans le fuseau du navigateur, pour préremplir les formulaires. */
export function localToday(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
