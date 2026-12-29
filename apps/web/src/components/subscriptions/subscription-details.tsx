'use client';

import { ExternalLink } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { SettleDue } from '@/components/settle-due';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/field';
import { api } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { frequencyLabel, PAYMENT_METHODS } from '@/lib/recurrence';
import {
  CATEGORIES,
  USAGES,
  type SubscriptionDetails as Details,
} from '@/lib/subscriptions';
import { useSave } from '@/lib/use-save';
import { PaymentHistory } from './payment-history';
import { SubscriptionForm } from './subscription-form';
import { StatusBadge } from './status-badge';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

const DateRow = ({ label, date }: { label: string; date: string | null }) =>
  date && <Row label={label}>{formatDate(date)}</Row>;

export function SubscriptionDetails({ subscription, onRemoved }: { subscription: Details; onRemoved: () => void }) {
  const [editing, setEditing] = useState(false);
  const { id, name, archived, currency, paymentMethod, paymentLabel, nextPaymentDate } = subscription;
  const path = `/subscriptions/${id}`;

  const archive = useSave(
    () => api<void>(`${path}/${archived ? 'restore' : 'archive'}`, { method: 'POST' }),
    () => {
      onRemoved();
      toast.success(archived ? `${name} désarchivé` : `${name} archivé`);
    },
  );
  const remove = useSave(
    () => api<void>(path, { method: 'DELETE' }),
    () => {
      onRemoved();
      toast.success(`${name} supprimé`);
    },
    id,
  );

  if (editing) return <SubscriptionForm subscription={subscription} onSaved={() => setEditing(false)} />;

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-2xl font-semibold tabular-nums">{formatMoney({ amount: subscription.price, currency })}</span>
        <span className="text-muted-foreground">
          {frequencyLabel(subscription.intervalUnit, subscription.intervalCount).toLowerCase()}
        </span>
        <StatusBadge subscription={subscription} />
      </div>

      {subscription.isDue && nextPaymentDate && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-md bg-attention-soft px-4 py-3 text-sm">
          <span>Échéance du {formatDate(nextPaymentDate)} à confirmer</span>
          <SettleDue due={{ kind: 'subscription', id, name, currency, amount: subscription.price, date: nextPaymentDate, isGross: false }} />
        </div>
      )}

      <dl className="mt-4 divide-y border-y">
        {subscription.status !== 'CANCELLED' && (
          <>
            <Row label="Équivalent mensuel">{formatMoney({ amount: subscription.monthlyCost, currency })}</Row>
            <Row label="Équivalent annuel">{formatMoney({ amount: subscription.annualCost, currency })}</Row>
          </>
        )}
        <Row label="Catégorie">{CATEGORIES[subscription.category]}</Row>
        <DateRow label="Prochain prélèvement" date={nextPaymentDate} />
        <DateRow label="Résiliation confirmée" date={subscription.cancellationConfirmedOn} />
        <DateRow label="Fin de l'accès" date={subscription.endDate} />
        <DateRow label="Début" date={subscription.startDate} />
        <Row label="Utilisation">{USAGES[subscription.usage]}</Row>
        {(paymentMethod || paymentLabel) && (
          <Row label="Moyen de paiement">
            {paymentMethod && PAYMENT_METHODS[paymentMethod]}
            {paymentMethod && paymentLabel && ', '}
            {paymentLabel}
          </Row>
        )}
        {subscription.url && (
          <Row label="Site du fournisseur">
            <a
              href={subscription.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-primary underline underline-offset-4"
            >
              {new URL(subscription.url).hostname}
              <ExternalLink className="size-3.5" />
            </a>
          </Row>
        )}
        {subscription.notes && (
          <Row label="Notes">
            <span className="whitespace-pre-wrap">{subscription.notes}</span>
          </Row>
        )}
      </dl>

      <PaymentHistory subscription={subscription} />

      <div className="mt-8 flex flex-wrap gap-2 border-t pt-5">
        <Button onClick={() => setEditing(true)}>Modifier</Button>
        <Button variant="outline" disabled={archive.isPending} onClick={() => archive.mutate()}>
          {archived ? 'Désarchiver' : 'Archiver'}
        </Button>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" className="text-destructive hover:bg-destructive/5 hover:text-destructive">
              Supprimer
            </Button>
          </DialogTrigger>
          <DialogContent
            title={`Supprimer ${name} ?`}
            description="L'abonnement et tous ses paiements seront effacés définitivement. Pour garder l'historique, archivez-le. Cela n'annule rien chez le fournisseur."
          >
            <FormError error={remove.error} />
            <div className="mt-2 flex flex-col gap-2 sm:flex-row-reverse">
              <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
                Supprimer définitivement
              </Button>
              <DialogClose asChild>
                <Button variant="outline">Conserver</Button>
              </DialogClose>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="mt-3">
        <FormError error={archive.error} />
      </div>
    </>
  );
}
