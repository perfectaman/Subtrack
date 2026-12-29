import { ItemRow } from '@/components/item-list';
import { SettleDue } from '@/components/settle-due';
import type { DueItem } from '@/lib/dashboard';
import { formatDate, formatMoney } from '@/lib/format';
import { frequencyLabel, RECURRING_STATUSES, type RecurringItem } from '@/lib/recurrence';

/** Ligne d'un revenu ou d'une dépense récurrents, avec confirmation si l'échéance est arrivée. */
export function RecurringRow({
  item,
  kind,
  amount,
  isGross = false,
  amountNote,
  onOpen,
}: {
  item: RecurringItem;
  kind: DueItem['kind'];
  amount: string;
  isGross?: boolean;
  amountNote?: string;
  onOpen: () => void;
}) {
  const { id, name, currency, nextDate, isDue, status } = item;
  const when =
    status === 'ACTIVE' && nextDate
      ? `${isDue ? 'prévu le' : 'prochain le'} ${formatDate(nextDate)}`
      : RECURRING_STATUSES[status].toLowerCase();
  return (
    <ItemRow
      name={name}
      details={`${frequencyLabel(item.intervalUnit, item.intervalCount)}, ${when}`}
      amount={formatMoney({ amount, currency })}
      amountNote={amountNote}
      action={isDue && nextDate && <SettleDue due={{ kind, id, name, currency, amount, date: nextDate, isGross }} />}
      onOpen={onOpen}
    />
  );
}
