import { addDays, formatDate, formatMoney, formatShortDate, relativeDay } from '@/lib/format';
import type { DueItem } from '@/lib/dashboard';
import { cn } from '@/lib/utils';

const DAYS = 30;

/** Les 30 prochains jours : case pleine pour une sortie d'argent, contour pour une rentrée seule. */
export function PaymentRibbon({ today, payments }: { today: string; payments: DueItem[] }) {
  const byDate = Map.groupBy(payments, ({ date }) => date);
  const days = Array.from({ length: DAYS }, (_, index) => addDays(today, index + 1));

  return (
    <section className="rounded-lg border bg-card">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 px-5 pt-4">
        <h2>30 prochains jours</h2>
        <p className="text-sm text-muted-foreground">Prévisions, rien n’est encore effectué</p>
      </header>

      <ol aria-hidden="true" className="mt-4 grid grid-cols-10 gap-1 px-5 sm:grid-cols-15 xl:grid-cols-30">
        {days.map((date) => {
          const due = byDate.get(date);
          const outgoing = due?.some(({ kind }) => kind !== 'income');
          const weekend = [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
          const firstOfMonth = date.endsWith('-01');
          return (
            <li
              key={date}
              title={due?.map((payment) => `${payment.name} : ${formatMoney(payment)}`).join('\n') ?? formatDate(date)}
              className={cn(
                'relative grid h-12 place-items-center rounded-sm text-sm tabular-nums',
                outgoing && 'bg-primary font-semibold text-primary-foreground',
                due && !outgoing && 'border-2 border-primary font-semibold text-primary',
                !due && 'text-muted-foreground',
                !due && weekend && 'bg-muted',
              )}
            >
              {firstOfMonth ? (
                <span className="text-center text-[11px] leading-tight">
                  1<br />
                  {formatDate(date, { month: 'short' })}
                </span>
              ) : (
                Number(date.slice(8))
              )}
              {due && due.length > 1 && (
                <span className="absolute -top-1.5 -right-1 grid size-4.5 place-items-center rounded-full border-2 border-card bg-foreground text-[10px]">
                  {due.length}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {payments.some(({ kind }) => kind === 'income') && (
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 px-5 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-xs bg-primary" /> Sortie d’argent
          </span>
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-xs border-2 border-primary" /> Revenu seulement
          </span>
        </p>
      )}

      {payments.length === 0 ? (
        <p className="px-5 py-5 text-sm text-muted-foreground">Rien de prévu d’ici le {formatDate(addDays(today, DAYS))}.</p>
      ) : (
        <ul className="mt-4 grid gap-x-10 border-t px-5 py-2 lg:grid-cols-2">
          {payments.map((payment) => (
            <li key={`${payment.id}${payment.date}`} className="flex items-baseline gap-3 py-1.5 text-sm">
              <span className="w-16 shrink-0 text-muted-foreground tabular-nums">{formatShortDate(payment.date)}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{payment.name}</span>
              <span className="text-[13px] text-muted-foreground max-sm:hidden">{relativeDay(payment.date, today)}</span>
              <span className={cn('text-right whitespace-nowrap tabular-nums sm:w-28', payment.kind === 'income' && 'font-medium text-primary')}>
                {payment.kind === 'income' && '+'}
                {formatMoney(payment)}
                {payment.isGross && ' brut'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
