import { Totals } from '@/components/money';
import { CATEGORIES, type DashboardData } from '@/lib/subscriptions';

export function CategoryBreakdown({ categories }: { categories: DashboardData['byCategory'] }) {
  const amounts = categories.map(({ monthly }) => Number(monthly[0]?.amount ?? 0));
  const max = Math.max(...amounts);

  return (
    <section className="rounded-lg border bg-card px-5 pt-4 pb-5">
      <h2>Coût mensuel par catégorie</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Abonnements actifs</p>
      <ul className="mt-5 space-y-4">
        {categories.map(({ category, monthly }, index) => (
          <li key={category}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>{CATEGORIES[category]}</span>
              <Totals totals={monthly} className="text-right font-medium" />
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
