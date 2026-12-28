import { addDays, formatDate, formatMoney, formatShortDate, relativeDay } from '@/lib/format';
import type { DuePayment } from '@/lib/subscriptions';
import { cn } from '@/lib/utils';

const DAYS = 30;

/** Les 30 prochains jours : une case par jour, remplie quand un prélèvement est prévu. */
export function PaymentRibbon({ today, payments }: { today: string; payments: DuePayment[] }) {
  const byDate = Map.groupBy(payments, ({ date }) => date);
  const days = Array.from({ length: DAYS }, (_, index) => addDays(today, index + 1));

  return (
    <section className="rounded-lg border bg-card">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 px-5 pt-4">
        <h2>30 prochains jours</h2>
        <p className="text-sm text-muted-foreground">Prélèvements prévus, pas encore effectués</p>
      </header>

      <ol aria-hidden="true" className="mt-4 grid grid-cols-10 gap-1 px-5 sm:grid-cols-15 xl:grid-cols-30">
        {days.map((date) => {
          const due = byDate.get(date);
          const weekend = [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
          const firstOfMonth = date.endsWith('-01');
          return (
            <li
              key={date}
              title={due?.map((payment) => `${payment.name} : ${formatMoney(payment)}`).join('\n') ?? formatDate(date)}
              className={cn(
                'relative grid h-12 place-items-center rounded-sm text-sm tabular-nums',
                due ? 'bg-primary font-semibold text-primary-foreground' : 'text-muted-foreground',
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

      {payments.length === 0 ? (
        <p className="px-5 py-5 text-sm text-muted-foreground">Aucun prélèvement prévu d’ici le {formatDate(addDays(today, DAYS))}.</p>
      ) : (
        <ul className="mt-4 grid gap-x-10 border-t px-5 py-2 lg:grid-cols-2">
          {payments.map((payment) => (
            <li key={`${payment.subscriptionId}${payment.date}`} className="flex items-baseline gap-3 py-1.5 text-sm">
              <span className="w-16 shrink-0 text-muted-foreground tabular-nums">{formatShortDate(payment.date)}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{payment.name}</span>
              <span className="text-[13px] text-muted-foreground max-sm:hidden">{relativeDay(payment.date, today)}</span>
              <span className="w-24 text-right tabular-nums">{formatMoney(payment)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
