'use client';

import Link from 'next/link';
import { FormError } from '@/components/ui/field';
import { EmptyList, ItemList } from '@/components/item-list';
import { api } from '@/lib/api';
import { REPORTED_CATEGORIES } from '@/lib/expenses';
import { formatCad } from '@/lib/format';
import { formatDays, type ExpenseLine, type Safety } from '@/lib/safety';
import { useSave } from '@/lib/use-save';
import { CheckRow } from './check-row';

const MEASURES = 3;
const lineName = ({ kind, name, category }: ExpenseLine) => (kind === 'limit' ? REPORTED_CATEGORIES[category] : name);

function lineDetails({ kind, category, essential, daysGained }: ExpenseLine): string {
  const source = {
    expense: REPORTED_CATEGORIES[category],
    subscription: 'Abonnement',
    limit: 'Limite de budget, au-delà des dépenses récurrentes',
    card: 'Paiement minimum de la carte, toujours compté',
  }[kind];
  return !essential && daysGained ? `${source}. Sans elle : ${formatDays(daysGained)} de plus` : source;
}

/** Les dépenses facultatives dont l'arrêt prolonge le plus l'autonomie. */
function Measures({ lines }: { lines: ExpenseLine[] }) {
  const optional = lines.filter(({ essential, daysGained }) => !essential && daysGained);
  if (optional.length === 0) return null;
  return (
    <p className="mt-3 text-sm">
      Au rythme actuel, ce qui prolongerait le plus votre autonomie :{' '}
      {optional
        .slice(0, MEASURES)
        .map((line) => `${lineName(line)} (${formatDays(line.daysGained ?? 0)} de plus)`)
        .join(', ')}
      .
    </p>
  );
}

export function Essentials({ safety: { lines, essentialMonthly } }: { safety: Safety }) {
  const save = useSave(({ kind, id, essential }: Pick<ExpenseLine, 'kind' | 'id' | 'essential'>) =>
    api<void>('/safety/essentials', { method: 'PUT', body: { kind, id, essential } }),
  );
  return (
    <section>
      <h2 className="mb-1">Dépenses essentielles</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Cochez ce que vous continueriez à payer sans salaire. Total coché : {formatCad(essentialMonthly)} par mois.
      </p>
      {lines.length === 0 ? (
        <EmptyList>
          Ajoutez vos{' '}
          <Link href="/depenses?ouvert=recurrente" className="text-primary underline underline-offset-4">
            dépenses récurrentes
          </Link>{' '}
          et vos{' '}
          <Link href="/budget?ouvert=limite" className="text-primary underline underline-offset-4">
            limites de budget
          </Link>
          .
        </EmptyList>
      ) : (
        <ItemList>
          {lines.map((line) => (
            <CheckRow
              key={`${line.kind}${line.id}`}
              label={lineName(line)}
              details={lineDetails(line)}
              amount={formatCad(line.monthly)}
              checked={line.essential}
              disabled={line.kind === 'card' || save.isPending}
              onChange={(essential) => save.mutate({ kind: line.kind, id: line.id, essential })}
            />
          ))}
        </ItemList>
      )}
      <Measures lines={lines} />
      <div className="mt-3 empty:hidden">
        <FormError error={save.error} />
      </div>
    </section>
  );
}
