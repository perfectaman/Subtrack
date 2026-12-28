import { Badge } from '@/components/ui/badge';
import { STATUSES, type Subscription } from '@/lib/subscriptions';

const VARIANTS = { ACTIVE: 'default', UPCOMING: 'outline', PAUSED: 'muted', CANCELLED: 'muted' } as const;

export function StatusBadge({ subscription: { status, isDue } }: { subscription: Subscription }) {
  if (isDue) return <Badge variant="attention">À confirmer</Badge>;
  return <Badge variant={VARIANTS[status]}>{STATUSES[status]}</Badge>;
}
