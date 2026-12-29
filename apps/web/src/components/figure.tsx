import type { ReactNode } from 'react';
import { Totals } from '@/components/money';
import type { Money } from '@/lib/format';
import { cn } from '@/lib/utils';

export function Figures({ className, children }: { className?: string; children: ReactNode }) {
  return <dl className={cn('grid gap-px overflow-hidden rounded-lg border bg-border', className)}>{children}</dl>;
}

export function Figure({ label, totals, note }: { label: string; totals: Money[]; note?: ReactNode }) {
  return <FigureText label={label} value={<Totals totals={totals} />} note={note} />;
}

export function FigureText({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="bg-card px-5 py-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-[1.625rem] leading-tight font-semibold tracking-tight tabular-nums">{value}</dd>
      {note && <dd className="mt-1.5 text-[13px] text-muted-foreground">{note}</dd>}
    </div>
  );
}
