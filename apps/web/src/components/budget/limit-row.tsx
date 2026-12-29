import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import type { BudgetCategory } from '@/lib/budget';
import { REPORTED_CATEGORIES } from '@/lib/expenses';
import { formatCad } from '@/lib/format';
import { cn } from '@/lib/utils';

export function LimitBadge({ status }: Pick<BudgetCategory, 'status'>) {
  if (status === 'OK') return null;
  return (
    <Badge variant="attention" className={cn(status === 'OVER' && 'bg-destructive/10 text-destructive')}>
      {status === 'OVER' ? 'Limite dépassée' : 'Dépassement prévu'}
    </Badge>
  );
}

function remainingText({ remaining, spent, limit }: BudgetCategory): string {
  const left = Number(remaining);
  if (left >= 0) return `Reste ${formatCad(left)}`;
  // Déjà dépassée par le réel, ou seulement si les échéances ont lieu.
  return Number(spent) > Number(limit) ? `${formatCad(-left)} de trop` : `${formatCad(-left)} de trop si tout est prélevé`;
}

/** Barre pleine pour le dépensé, claire pour le prévu. Le repère marque la limite si elle est dépassée. */
function LimitBar({ limit, spent, scheduled }: { limit: number; spent: number; scheduled: number }) {
  const scale = Math.max(limit, spent + scheduled) || 1;
  const width = (value: number) => `${(value / scale) * 100}%`;
  const exceeded = spent + scheduled > limit;
  return (
    <div aria-hidden="true" className="relative mt-2 flex h-2 gap-0.5 rounded-r bg-muted">
      {spent > 0 && <div className={cn('h-full rounded-r bg-primary', spent > limit && 'bg-destructive')} style={{ width: width(spent) }} />}
      {scheduled > 0 && <div className="h-full rounded-r bg-primary/35" style={{ width: width(scheduled) }} />}
      {exceeded && <div className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `min(${width(limit)}, calc(100% - 2px))` }} />}
    </div>
  );
}

export function LimitRow({ row, onOpen }: { row: BudgetCategory; onOpen: () => void }) {
  const { category, limit, spent, scheduled, status } = row;
  const details: ReactNode = (
    <>
      {formatCad(spent)} dépensés
      {Number(scheduled) > 0 && `, ${formatCad(scheduled)} encore prévus`}
    </>
  );
  return (
    <li className="relative px-4 py-3 hover:bg-muted/60">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpen}
            className="text-left font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            {REPORTED_CATEGORIES[category]}
          </button>
          <LimitBadge status={status} />
        </span>
        <span className="text-sm tabular-nums">
          {limit === null ? <span className="text-primary">Fixer une limite</span> : `Limite de ${formatCad(limit)}`}
        </span>
      </div>
      {limit !== null && <LimitBar limit={Number(limit)} spent={Number(spent)} scheduled={Number(scheduled)} />}
      <div className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-[13px] text-muted-foreground tabular-nums">
        <span>{details}</span>
        {limit !== null && <span>{remainingText(row)}</span>}
      </div>
    </li>
  );
}
