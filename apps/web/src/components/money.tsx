import { formatMoney, visibleTotals, type Money } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Un total par devise, dollars canadiens d'abord. Rien n'est converti. */
export function Totals({ totals, className }: { totals: Money[]; className?: string }) {
  const [primary, ...others] = visibleTotals(totals);
  if (!primary) return null;
  return (
    <span className={cn('tabular-nums', className)}>
      {formatMoney(primary)}
      {others.map((money) => (
        <span key={money.currency} className="block text-sm font-normal tracking-normal text-muted-foreground">
          et {formatMoney(money)}
        </span>
      ))}
    </span>
  );
}
