'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Field, FormError, Input } from '@/components/ui/field';
import { api } from '@/lib/api';
import type { DueItem } from '@/lib/dashboard';
import { formatDate, localToday } from '@/lib/format';
import { useSave } from '@/lib/use-save';

const PATHS = { subscription: '/subscriptions', expense: '/expenses/recurring', income: '/incomes/sources', commitment: '/commitments', card: '/cards' };

const OUTGOING = {
  amount: 'Montant payé',
  date: 'Date du paiement',
  submit: 'Enregistrer le paiement',
  done: 'Paiement enregistré',
  skip: 'Aucun prélèvement',
};
const PURCHASE = { ...OUTGOING, submit: 'Enregistrer la dépense', done: 'Dépense enregistrée', skip: "N'a pas eu lieu" };
const CARD = { ...OUTGOING, skip: 'Passer cette échéance' };
const INCOMING = {
  amount: 'Montant reçu',
  date: 'Date de réception',
  submit: 'Enregistrer le revenu',
  done: 'Revenu enregistré',
  skip: 'Rien reçu',
};

const LABELS = { subscription: OUTGOING, expense: OUTGOING, commitment: PURCHASE, income: INCOMING, card: CARD };

/** Transforme une échéance prévue en montant réel, ou la passe s'il ne s'est rien produit. */
export function SettleDue({ due }: { due: DueItem }) {
  const [open, setOpen] = useState(false);
  const labels = LABELS[due.kind];
  const path = `${PATHS[due.kind]}/${due.id}`;
  const done = (message: string) => () => {
    setOpen(false);
    toast.success(`${message} : ${due.name}`);
  };
  const confirm = useSave(
    (body: Record<string, FormDataEntryValue>) => api<void>(`${path}/confirm-due`, { method: 'POST', body }),
    done(labels.done),
  );
  const skip = useSave(
    () => api<void>(`${path}/skip-due`, { method: 'POST', body: { dueDate: due.date } }),
    done(due.kind === 'commitment' ? 'Engagement retiré' : 'Échéance passée'),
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
            <Field
              label={`${labels.amount} (${due.currency})`}
              hint={due.isGross ? 'Le montant net déposé, pas le montant brut.' : undefined}
            >
              <Input
                name="amount"
                inputMode="decimal"
                required
                defaultValue={due.isGross ? '' : due.amount.replace('.', ',')}
              />
            </Field>
            <Field label={labels.date}>
              <Input name="settledOn" type="date" required defaultValue={due.date} max={localToday()} />
            </Field>
          </div>
          <FormError error={confirm.error ?? skip.error} />
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <Button type="submit" disabled={pending}>
              {labels.submit}
            </Button>
            <Button variant="outline" type="button" disabled={pending} onClick={() => skip.mutate()}>
              {labels.skip}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
