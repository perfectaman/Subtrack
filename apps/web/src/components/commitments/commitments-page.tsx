'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyList, ItemList, ItemRow } from '@/components/item-list';
import { LoadError } from '@/components/load-error';
import { SettleDue } from '@/components/settle-due';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { commitmentsQuery, type Commitment, type Decision } from '@/lib/commitments';
import { REPORTED_CATEGORIES } from '@/lib/expenses';
import { formatDate, formatMoney } from '@/lib/format';
import { frequencyLabel } from '@/lib/recurrence';
import { subscriptionsQuery } from '@/lib/subscriptions';
import { usePanel } from '@/lib/use-panel';
import { useSave } from '@/lib/use-save';
import { CommitmentForm } from './commitment-form';
import { SimulationResult } from './simulation';

const NEW = 'nouveau';

const describe = ({ intervalUnit, intervalCount, plannedOn }: Commitment) =>
  intervalUnit && intervalCount
    ? `${frequencyLabel(intervalUnit, intervalCount)}, dès le ${formatDate(plannedOn)}`
    : `Une seule fois, le ${formatDate(plannedOn)}`;

const RESULTS: Record<Decision['kind'], { message: string; page?: string }> = {
  subscription: { message: 'ajouté à vos abonnements. Vérifiez sa catégorie.', page: '/abonnements' },
  expense: { message: 'ajouté à vos dépenses récurrentes.', page: '/depenses' },
  commitment: { message: 'compté dans vos prévisions.' },
};

function DecideButton({ commitment }: { commitment: Commitment }) {
  const router = useRouter();
  const decide = useSave(
    () => api<Decision>(`/commitments/${commitment.id}/decide`, { method: 'POST' }),
    ({ kind, id }) => {
      const { message, page } = RESULTS[kind];
      toast.success(`${commitment.name} ${message}`, {
        action: page ? { label: 'Ouvrir', onClick: () => router.push(`${page}?ouvert=${id}`) } : undefined,
      });
    },
  );
  return (
    <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate(undefined, { onError: (e) => toast.error(e.message) })}>
      Je m’engage
    </Button>
  );
}

function ReconsiderButton({ commitment }: { commitment: Commitment }) {
  const reconsider = useSave(
    () => api<void>(`/commitments/${commitment.id}/reconsider`, { method: 'POST' }),
    () => toast.success(`${commitment.name} remis à l’étude`),
  );
  return (
    <Button size="sm" variant="ghost" disabled={reconsider.isPending} onClick={() => reconsider.mutate()}>
      Remettre à l’étude
    </Button>
  );
}

function Studied({ items, excluded, onToggle, onOpen }: {
  items: Commitment[];
  excluded: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  return (
    <section>
      <h2 className="mb-1">À l’étude</h2>
      <p className="mb-3 text-sm text-muted-foreground">Cochez ce que vous voulez simuler ensemble.</p>
      {items.length === 0 ? (
        <EmptyList>Ajoutez un abonnement, une facture ou un achat pour voir son effet avant de vous engager.</EmptyList>
      ) : (
        <ItemList>
          {items.map((item) => (
            <ItemRow
              key={item.id}
              name={item.name}
              details={`${describe(item)}${item.isDue ? ' (date passée)' : ''}`}
              amount={formatMoney(item)}
              amountNote={REPORTED_CATEGORIES[item.category]}
              leading={
                <label className="-m-2 grid size-10 cursor-pointer place-items-center">
                  <input
                    type="checkbox"
                    aria-label={`Simuler ${item.name}`}
                    className="size-4.5 accent-primary"
                    checked={!excluded.has(item.id)}
                    onChange={() => onToggle(item.id)}
                  />
                </label>
              }
              action={<DecideButton commitment={item} />}
              onOpen={() => onOpen(item.id)}
            />
          ))}
        </ItemList>
      )}
    </section>
  );
}

export function CommitmentsPage() {
  const router = useRouter();
  const { opened, open, close } = usePanel();
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const commitments = useQuery(commitmentsQuery);
  const subscriptions = useQuery(subscriptionsQuery(false));

  const error = commitments.error ?? subscriptions.error;
  if (!commitments.data || !subscriptions.data) {
    return error ? <LoadError error={error} onRetry={() => void Promise.all([commitments.refetch(), subscriptions.refetch()])} /> : null;
  }

  const studied = commitments.data.filter(({ decided }) => !decided);
  const decided = commitments.data.filter((item) => item.decided);
  const upcoming = subscriptions.data.filter(({ status }) => status === 'UPCOMING');
  const simulated = studied.filter(({ id }) => !excluded.has(id)).map(({ id }) => id);
  const current = commitments.data.find(({ id }) => id === opened);

  const toggle = (id: string) =>
    setExcluded((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Abonnements à venir</h1>
        <Button onClick={() => open(NEW)}>
          <Plus /> Simuler un engagement
        </Button>
      </div>

      <div className="mt-6 space-y-8">
        <Studied items={studied} excluded={excluded} onToggle={toggle} onOpen={open} />
        {simulated.length > 0 && <SimulationResult ids={simulated} />}

        <section>
          <h2 className="mb-1">Décidés</h2>
          <p className="mb-3 text-sm text-muted-foreground">Déjà comptés dans vos prévisions.</p>
          {decided.length + upcoming.length === 0 ? (
            <EmptyList>Vos abonnements à venir et vos achats décidés apparaîtront ici.</EmptyList>
          ) : (
            <ItemList>
              {upcoming.map((item) => (
                <ItemRow
                  key={item.id}
                  name={item.name}
                  details={`${frequencyLabel(item.intervalUnit, item.intervalCount)}${item.nextPaymentDate ? `, dès le ${formatDate(item.nextPaymentDate)}` : ''}`}
                  amount={formatMoney({ amount: item.price, currency: item.currency })}
                  amountNote="Abonnement"
                  onOpen={() => router.push(`/abonnements?ouvert=${item.id}`)}
                />
              ))}
              {decided.map((item) => (
                <ItemRow
                  key={item.id}
                  name={item.name}
                  details={describe(item)}
                  amount={formatMoney(item)}
                  amountNote={REPORTED_CATEGORIES[item.category]}
                  action={
                    item.isDue ? (
                      <SettleDue due={{ ...item, kind: 'commitment', date: item.plannedOn, isGross: false }} />
                    ) : (
                      <ReconsiderButton commitment={item} />
                    )
                  }
                  onOpen={() => open(item.id)}
                />
              ))}
            </ItemList>
          )}
        </section>
      </div>

      <Dialog open={opened !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {(opened === NEW || current) && (
          <DialogContent side="right" title={current?.name ?? 'Simuler un engagement'}>
            <CommitmentForm commitment={current} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
