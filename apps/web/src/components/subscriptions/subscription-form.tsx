'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { AmountFields, ChoiceField, FrequencyFields, Options, PaymentFields, readForm } from '@/components/form-fields';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/field';
import { api } from '@/lib/api';
import { localToday } from '@/lib/format';
import { CATEGORIES, STATUSES, USAGES, type Subscription } from '@/lib/subscriptions';
import { useSave } from '@/lib/use-save';

export function SubscriptionForm({
  subscription,
  onSaved,
}: {
  subscription?: Subscription;
  onSaved: (saved: Subscription) => void;
}) {
  const [status, setStatus] = useState<Subscription['status']>(subscription?.status ?? 'ACTIVE');

  const save = useSave(
    (body: Record<string, unknown>) =>
      subscription
        ? api<Subscription>(`/subscriptions/${subscription.id}`, { method: 'PUT', body })
        : api<Subscription>('/subscriptions', { method: 'POST', body }),
    (saved) => {
      toast.success(subscription ? 'Modifications enregistrées' : `${saved.name} ajouté`);
      onSaved(saved);
    },
  );

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(readForm(event.currentTarget));
  };

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-2 gap-x-4 gap-y-4">
      <Field label="Fournisseur" className="col-span-2">
        <Input name="name" required maxLength={120} defaultValue={subscription?.name} autoComplete="off" />
      </Field>
      <AmountFields
        name="price"
        label="Prix par prélèvement"
        hint="Taxes incluses, comme sur votre relevé."
        amount={subscription?.price}
        currency={subscription?.currency}
      />
      <ChoiceField label="Catégorie" name="category" labels={CATEGORIES} value={subscription?.category} />
      <FrequencyFields value={subscription} />

      <Field label="Statut" className="col-span-2 sm:col-span-1">
        <Select name="status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
          <Options labels={STATUSES} />
        </Select>
      </Field>
      {status === 'CANCELLED' ? (
        <>
          <Field
            label="Confirmation du fournisseur"
            hint="Date du courriel ou de l'avis reçu. Sans confirmation, gardez l'abonnement actif."
            className="col-span-2 sm:col-span-1"
          >
            <Input
              name="cancellationConfirmedOn"
              type="date"
              required
              max={localToday()}
              defaultValue={subscription?.cancellationConfirmedOn ?? ''}
            />
          </Field>
          <Field label="Fin de l'accès" className="col-span-2 sm:col-span-1">
            <Input name="endDate" type="date" defaultValue={subscription?.endDate ?? ''} />
          </Field>
        </>
      ) : (
        <Field
          label={status === 'UPCOMING' ? 'Premier prélèvement' : 'Prochain prélèvement'}
          className="col-span-2 sm:col-span-1"
        >
          <Input
            name="nextPaymentDate"
            type="date"
            required={status !== 'PAUSED'}
            defaultValue={subscription?.nextPaymentDate ?? ''}
          />
        </Field>
      )}
      <Field label="Date de début" className="col-span-2 sm:col-span-1">
        <Input name="startDate" type="date" defaultValue={subscription?.startDate ?? ''} />
      </Field>
      <Field label="Utilisation" className="col-span-2 sm:col-span-1">
        <Select name="usage" defaultValue={subscription?.usage ?? 'UNSPECIFIED'}>
          <Options labels={USAGES} />
        </Select>
      </Field>
      <PaymentFields method={subscription?.paymentMethod} label={subscription?.paymentLabel} />
      <Field label="Site du fournisseur" className="col-span-2">
        <Input name="url" inputMode="url" maxLength={500} placeholder="https://" defaultValue={subscription?.url ?? ''} />
      </Field>
      <Field label="Notes" className="col-span-2">
        <Textarea name="notes" maxLength={2000} defaultValue={subscription?.notes ?? ''} />
      </Field>
      <div className="col-span-2 space-y-4">
        <FormError error={save.error} />
        <Button type="submit" disabled={save.isPending} className="w-full sm:w-auto">
          {subscription ? 'Enregistrer les modifications' : "Ajouter l'abonnement"}
        </Button>
      </div>
    </form>
  );
}
