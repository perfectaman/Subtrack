export interface Money {
  currency: string;
  amount: string;
}

export function formatMoney({ amount, currency }: Money): string {
  return new Intl.NumberFormat('fr-CA', { style: 'currency', currency }).format(Number(amount));
}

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
