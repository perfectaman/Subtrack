'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/field';
import { formatDate, formatMoney } from '@/lib/format';
import {
  CATEGORIES,
  frequencyLabel,
  STATUSES,
  subscriptionQuery,
  subscriptionsQuery,
  type Subscription,
} from '@/lib/subscriptions';
import { cn } from '@/lib/utils';
import { StatusBadge } from './status-badge';
import { SubscriptionDetails } from './subscription-details';
import { SubscriptionForm } from './subscription-form';

const PATH = '/abonnements';
const NEW = 'nouveau';

const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function DetailsPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error, refetch } = useQuery(subscriptionQuery(id));
  return (
    <DialogContent side="right" title={data?.name ?? 'Abonnement'}>
      {data && <SubscriptionDetails subscription={data} onRemoved={onClose} />}
      {error && !data && <LoadError error={error} onRetry={() => void refetch()} />}
    </DialogContent>
  );
}

function SubscriptionTable({ items, onOpen }: { items: Subscription[]; onOpen: (id: string) => void }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <table className="w-full text-left text-sm">
        <thead className="hidden border-b text-muted-foreground md:table-header-group">
          <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:font-medium">
            <th>Fournisseur</th>
            <th>Statut</th>
            <th>Prochain prélèvement</th>
            <th className="text-right">Prix</th>
            <th className="text-right">Par mois</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {items.map((item) => (
            <tr
              key={item.id}
              className="relative grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-muted/60 md:table-row md:[&>td]:px-4 md:[&>td]:py-3"
            >
              <td>
                <button
                  type="button"
                  onClick={() => onOpen(item.id)}
                  className="text-left text-[15px] font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                >
                  {item.name}
                </button>
                <span className="block text-[13px] text-muted-foreground">{CATEGORIES[item.category]}</span>
              </td>
              <td className="order-3">
                <StatusBadge subscription={item} />
              </td>
              <td className={cn('order-4 text-right text-muted-foreground md:text-left md:text-foreground', !item.nextPaymentDate && 'max-md:hidden')}>
                {item.nextPaymentDate ? formatDate(item.nextPaymentDate, { dateStyle: 'medium' }) : 'Aucun'}
              </td>
              <td className="text-right tabular-nums">
                <span className="font-medium">{formatMoney({ amount: item.price, currency: item.currency })}</span>
                <span className="block text-[13px] text-muted-foreground">
                  {frequencyLabel(item.intervalUnit, item.intervalCount).toLowerCase()}
                </span>
              </td>
              <td className="text-right tabular-nums max-md:hidden">
                {item.status === 'CANCELLED' ? 'Aucun' : formatMoney({ amount: item.monthlyCost, currency: item.currency })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SubscriptionsPage() {
  const router = useRouter();
  // Le panneau ouvert vit dans l'adresse : le bouton Retour du téléphone le ferme.
  const opened = useSearchParams().get('ouvert');
  const open = (id: string) => router.push(`${PATH}?ouvert=${id}`, { scroll: false });
  const close = () => router.replace(PATH, { scroll: false });

  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const { data, error, refetch } = useQuery(subscriptionsQuery(archived));

  const visible = data?.filter(
    (item) => (!status || item.status === status) && normalize(item.name).includes(normalize(search.trim())),
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Abonnements</h1>
        <Button onClick={() => open(NEW)}>
          <Plus /> Ajouter un abonnement
        </Button>
      </div>

      <div className="mt-6 mb-4 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Affichage" className="flex rounded-md border border-input bg-card p-0.5">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={archived === value}
              onClick={() => setArchived(value)}
              className={cn(
                'h-9 rounded-sm px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-7.5',
                archived === value ? 'bg-secondary font-medium text-secondary-foreground' : 'text-muted-foreground',
              )}
            >
              {value ? 'Archivés' : 'Courants'}
            </button>
          ))}
        </div>
        <Input
          type="search"
          aria-label="Rechercher un fournisseur"
          placeholder="Rechercher un fournisseur"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="sm:w-60"
        />
        <div className="w-full sm:w-44">
          <Select aria-label="Filtrer par statut" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Tous les statuts</option>
            {Object.entries(STATUSES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error && !data && <LoadError error={error} onRetry={() => void refetch()} />}
      {visible && visible.length > 0 && <SubscriptionTable items={visible} onOpen={open} />}
      {visible?.length === 0 && (
        <p className="border-y py-10 text-center text-muted-foreground">
          {data?.length
            ? 'Aucun abonnement ne correspond à ces filtres.'
            : archived
              ? 'Aucun abonnement archivé.'
              : 'Aucun abonnement pour le moment. Ajoutez le premier avec votre dernier relevé sous les yeux.'}
        </p>
      )}

      <Dialog open={opened !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {opened === NEW && (
          <DialogContent side="right" title="Ajouter un abonnement">
            <SubscriptionForm onSaved={close} />
          </DialogContent>
        )}
        {opened && opened !== NEW && <DetailsPanel key={opened} id={opened} onClose={close} />}
      </Dialog>
    </>
  );
}
