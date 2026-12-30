import { Badge } from '@/components/ui/badge';
import type { CardTotals, UtilizationLevel } from '@/lib/cards';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const LEVELS: Record<UtilizationLevel, { label: string; badge: string; bar: string }> = {
  LOW: { label: 'Utilisation faible', badge: '', bar: 'bg-primary' },
  MODERATE: { label: 'Utilisation modérée', badge: 'bg-attention-soft text-attention', bar: 'bg-chart-out' },
  HIGH: { label: 'Utilisation élevée', badge: 'bg-destructive/10 text-destructive', bar: 'bg-destructive' },
  NEAR_LIMIT: { label: 'Proche de la limite', badge: 'bg-destructive text-white', bar: 'bg-destructive' },
};

export const UtilizationBadge = ({ level }: { level: UtilizationLevel }) => (
  <Badge className={LEVELS[level].badge}>{LEVELS[level].label}</Badge>
);

export const formatPercent = (value: number) => `${formatNumber(value)} %`;

/** Part de la limite utilisée. Le repère marque les 30 % conseillés. */
export function UtilizationBar({ utilization, level, label }: Pick<CardTotals, 'utilization' | 'level'> & { label: string }) {
  const percent = Math.min(100, utilization);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={formatPercent(utilization)}
      className="relative mt-2 h-2 rounded-r bg-muted"
    >
      <div className={cn('h-full rounded-r', LEVELS[level].bar)} style={{ width: `${percent}%` }} />
      <div className="absolute -inset-y-1 left-[30%] w-0.5 bg-foreground/60" />
    </div>
  );
}
