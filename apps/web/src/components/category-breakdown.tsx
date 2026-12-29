import { Totals } from '@/components/money';
import type { Money } from '@/lib/format';

export function CategoryBreakdown({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: { label: string; totals: Money[] }[];
}) {
  const amounts = rows.map(({ totals }) => Number(totals[0]?.amount ?? 0));
  const max = Math.max(...amounts);

  return (
    <section className="rounded-lg border bg-card px-5 pt-4 pb-5">
      <h2>{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      <ul className="mt-5 space-y-4">
        {rows.map(({ label, totals }, index) => (
          <li key={label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>{label}</span>
              <Totals totals={totals} className="text-right font-medium" />
            </div>
            {/* Pas de barre pour une autre devise : sa longueur ne serait pas comparable. */}
            {!!amounts[index] && (
              <div aria-hidden="true" className="mt-1.5 h-2 rounded-r bg-muted">
                <div className="h-full rounded-r bg-primary" style={{ width: `${(amounts[index] / max) * 100}%` }} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
