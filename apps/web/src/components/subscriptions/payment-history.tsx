'use client';

import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/field';
import { api } from '@/lib/api';
import { formatDate, formatMoney, localToday } from '@/lib/format';
import { useSubscriptionMutation, type SubscriptionDetails } from '@/lib/subscriptions';

export function PaymentHistory({ subscription }: { subscription: SubscriptionDetails }) {
  const [adding, setAdding] = useState(false);
  const path = `/subscriptions/${subscription.id}/payments`;
  const add = useSubscriptionMutation(
    (body: Record<string, FormDataEntryValue>) => api<void>(path, { method: 'POST', body }),
    () => {
      setAdding(false);
      toast.success('Paiement ajouté');
    },
  );
  const remove = useSubscriptionMutation(
    (id: string) => api<void>(`${path}/${id}`, { method: 'DELETE' }),
    () => toast.success('Paiement retiré'),
  );

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    add.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  };

  return (
    <section className="mt-7">
      <div className="flex items-center justify-between gap-3">
        <h2>Paiements confirmés</h2>
        {!adding && (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            Ajouter un paiement
          </Button>
        )}
      </div>
      {adding && (
        <form onSubmit={onSubmit} className="mt-3 space-y-3 rounded-md bg-muted p-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label={`Montant (${subscription.currency})`}>
              <Input name="amount" inputMode="decimal" required defaultValue={subscription.price.replace('.', ',')} />
            </Field>
            <Field label="Date">
              <Input name="paidOn" type="date" required max={localToday()} />
            </Field>
          </div>
          <p className="text-[13px] text-muted-foreground">Pour un paiement passé : la prochaine échéance ne change pas.</p>
          <FormError error={add.error} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={add.isPending}>
              Ajouter
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Fermer
            </Button>
          </div>
        </form>
      )}
      <FormError error={remove.error} />
      {subscription.payments.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Aucun paiement confirmé. Ils s’ajoutent ici quand vous confirmez une échéance.
        </p>
      ) : (
        <ul className="mt-3 divide-y border-y">
          {subscription.payments.map((payment) => (
            <li key={payment.id} className="flex items-center gap-3 py-1 text-sm">
              <span className="flex-1">{formatDate(payment.paidOn)}</span>
              <span className="font-medium tabular-nums">{formatMoney(payment)}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Retirer le paiement du ${formatDate(payment.paidOn)}`}
                title="Retirer ce paiement"
                disabled={remove.isPending}
                onClick={() => remove.mutate(payment.id)}
              >
                <Trash2 className="text-muted-foreground" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
