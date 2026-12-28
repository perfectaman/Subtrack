'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/field';
import { api } from '@/lib/api';
import { localToday } from '@/lib/format';
import {
  CATEGORIES,
  CURRENCIES,
  FREQUENCIES,
  INTERVAL_UNITS,
  PAYMENT_METHODS,
  STATUSES,
  USAGES,
  useSubscriptionMutation,
  type Subscription,
} from '@/lib/subscriptions';

const CUSTOM = 'custom';

function Options({ labels }: { labels: Record<string, string> }) {
  return Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

function initialFrequency(subscription?: Subscription): string {
  if (!subscription) return '2'; // Chaque mois
  const index = FREQUENCIES.findIndex(
    ({ unit, count }) => unit === subscription.intervalUnit && count === subscription.intervalCount,
  );
  return index === -1 ? CUSTOM : String(index);
}

export function SubscriptionForm({
  subscription,
  onSaved,
}: {
  subscription?: Subscription;
  onSaved: (saved: Subscription) => void;
}) {
  const [status, setStatus] = useState<Subscription['status']>(subscription?.status ?? 'ACTIVE');
  const [frequency, setFrequency] = useState(() => initialFrequency(subscription));

  const save = useSubscriptionMutation(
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
    const { frequency: choice, customCount, customUnit, ...fields } = Object.fromEntries(new FormData(event.currentTarget));
    const preset = FREQUENCIES[Number(choice)];
    save.mutate({
      ...fields,
      intervalUnit: preset?.unit ?? customUnit,
      intervalCount: preset?.count ?? Number(customCount),
    });
  };

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-2 gap-x-4 gap-y-4">
      <Field label="Fournisseur" className="col-span-2">
        <Input name="name" required maxLength={120} defaultValue={subscription?.name} autoComplete="off" />
      </Field>
      <Field label="Prix par prélèvement" hint="Taxes incluses, comme sur votre relevé.">
        <Input name="price" inputMode="decimal" required placeholder="0,00" defaultValue={subscription?.price.replace('.', ',')} />
      </Field>
      <Field label="Devise">
        <Select name="currency" defaultValue={subscription?.currency ?? 'CAD'}>
          {CURRENCIES.map((currency) => (
            <option key={currency}>{currency}</option>
          ))}
        </Select>
      </Field>
      <Field label="Fréquence">
        <Select name="frequency" value={frequency} onChange={(event) => setFrequency(event.target.value)}>
          {FREQUENCIES.map(({ label }, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
          <option value={CUSTOM}>Autre fréquence</option>
        </Select>
      </Field>
      <Field label="Catégorie">
        <Select name="category" required defaultValue={subscription?.category ?? ''}>
          <option value="" disabled>
            Choisir
          </option>
          <Options labels={CATEGORIES} />
        </Select>
      </Field>
      {frequency === CUSTOM && (
        <>
          <Field label="Un prélèvement tous les">
            <Input name="customCount" type="number" min={1} max={366} required defaultValue={subscription?.intervalCount ?? 1} />
          </Field>
          <Field label="Unité">
            <Select name="customUnit" defaultValue={subscription?.intervalUnit ?? 'MONTH'}>
              <Options labels={INTERVAL_UNITS} />
            </Select>
          </Field>
        </>
      )}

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
      <Field label="Moyen de paiement" className="col-span-2 sm:col-span-1">
        <Select name="paymentMethod" defaultValue={subscription?.paymentMethod ?? ''}>
          <option value="">Non précisé</option>
          <Options labels={PAYMENT_METHODS} />
        </Select>
      </Field>
      <Field label="Repère" hint="Par exemple « Visa perso ». Jamais de numéro." className="col-span-2 sm:col-span-1">
        <Input name="paymentLabel" maxLength={60} autoComplete="off" defaultValue={subscription?.paymentLabel ?? ''} />
      </Field>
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
