import Link from 'next/link';
import { Figures, FigureText } from '@/components/figure';
import { Badge } from '@/components/ui/badge';
import { formatCad } from '@/lib/format';
import { outlookText, type Goal, type SavingsOverview } from '@/lib/savings';

export function GoalBadge({ goal: { status, closed } }: { goal: Goal }) {
  if (closed || (status !== 'LATE' && status !== 'OVERDUE')) return null;
  return <Badge variant="attention">{status === 'LATE' ? 'Rythme insuffisant' : 'Date dépassée'}</Badge>;
}

export function GoalBar({ goal: { name, percent } }: { goal: Goal }) {
  return (
    <div
      role="progressbar"
      aria-label={`Progression de ${name}`}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="mt-2 h-2 rounded-r bg-muted"
    >
      <div className="h-full rounded-r bg-primary" style={{ width: `${percent}%` }} />
    </div>
  );
}

export function GoalRow({ goal, href }: { goal: Goal; href: string }) {
  return (
    <li className="relative px-4 py-3 hover:bg-muted/60">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="flex min-w-0 items-center gap-2">
          <Link
            href={href}
            scroll={false}
            className="truncate font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            {goal.name}
          </Link>
          <GoalBadge goal={goal} />
        </span>
        <span className="text-sm tabular-nums">
          <span className="font-medium">{formatCad(goal.saved)}</span> sur {formatCad(goal.target)}
        </span>
      </div>
      <GoalBar goal={goal} />
      <div className="mt-1.5 flex justify-between gap-x-4 text-[13px] text-muted-foreground tabular-nums">
        <span>{outlookText(goal)}</span>
        <span className="whitespace-nowrap">{goal.percent} %</span>
      </div>
    </li>
  );
}

export function SavingsFigures({ savings, capacity, planned }: { savings: SavingsOverview; capacity: string | null; planned: string }) {
  return (
    <Figures className="sm:grid-cols-3">
      <FigureText label="Épargné au total" value={formatCad(savings.totalSaved)} note="Tous vos objectifs" />
      <FigureText
        label="Épargné ce mois-ci"
        value={formatCad(savings.savedThisMonth)}
        note={Number(planned) ? `Versements prévus : ${formatCad(planned)} par mois` : 'Aucun versement prévu'}
      />
      <FigureText
        label="Capacité d’épargne restante"
        value={capacity === null ? '—' : formatCad(Number(capacity) - Number(planned))}
        note={capacity === null ? 'Demande un revenu récurrent' : 'Par mois, versements prévus déduits'}
      />
    </Figures>
  );
}
