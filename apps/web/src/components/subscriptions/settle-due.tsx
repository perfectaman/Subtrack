'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Field, FormError, Input } from '@/components/ui/field';
import { api } from '@/lib/api';
import { formatDate, localToday } from '@/lib/format';
import { useSubscriptionMutation, type DuePayment } from '@/lib/subscriptions';

/** Transforme une échéance prévue en paiement réel, ou la passe si rien n'a été prélevé. */
export function SettleDue({ due }: { due: DuePayment }) {
  const [open, setOpen] = useState(false);
  const path = `/subscriptions/${due.subscriptionId}`;
  const done = (message: string) => () => {
    setOpen(false);
    toast.success(message);
  };
  const confirm = useSubscriptionMutation(
    (body: Record<string, FormDataEntryValue>) => api<void>(`${path}/confirm-due`, { method: 'POST', body }),
    done(`Paiement enregistré : ${due.name}`),
  );
  const skip = useSubscriptionMutation(
    () => api<void>(`${path}/skip-due`, { method: 'POST', body: { dueDate: due.date } }),
    done(`Échéance passée sans paiement : ${due.name}`),
  );
  const pending = confirm.isPending || skip.isPending;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    confirm.mutate({ ...Object.fromEntries(new FormData(event.currentTarget)), dueDate: due.date });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Confirmer</Button>
      </DialogTrigger>
      <DialogContent title={due.name} description={`Échéance du ${formatDate(due.date)}. Vérifiez le montant sur votre relevé.`}>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label={`Montant payé (${due.currency})`}>
              <Input name="amount" inputMode="decimal" required defaultValue={due.amount.replace('.', ',')} />
            </Field>
            <Field label="Date du paiement">
              <Input name="paidOn" type="date" required defaultValue={due.date} max={localToday()} />
            </Field>
          </div>
          <FormError error={confirm.error ?? skip.error} />
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <Button type="submit" disabled={pending}>
              Enregistrer le paiement
            </Button>
            <Button variant="outline" type="button" disabled={pending} onClick={() => skip.mutate()}>
              Aucun prélèvement
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
