'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Field, Input, Select } from '@/components/ui/field';
import { cardLabel, cardsQuery } from '@/lib/cards';
import {
  CURRENCIES,
  FREQUENCIES,
  INTERVAL_UNITS,
  PAYMENT_METHODS,
  RECURRING_STATUSES,
  type PaymentMethod,
  type Recurrence,
  type RecurringItem,
} from '@/lib/recurrence';

const CUSTOM = 'custom';
const ONCE = 'once';
const HALF = 'col-span-2 sm:col-span-1';

export function Options({ labels }: { labels: Record<string, string> }) {
  return Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

/** Liste sans valeur par défaut : oblige à choisir plutôt qu'à accepter un choix arbitraire. */
export function ChoiceField({
  label,
  name,
  labels,
  value,
  hint,
}: {
  label: string;
  name: string;
  labels: Record<string, string>;
  value?: string;
  hint?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      <Select name={name} required defaultValue={value ?? ''}>
        <option value="" disabled>
          Choisir
        </option>
        <Options labels={labels} />
      </Select>
    </Field>
  );
}

export function AmountFields({
  name = 'amount',
  label,
  hint,
  amount,
  currency,
}: {
  name?: string;
  label: string;
  hint?: string;
  amount?: string;
  currency?: string;
}) {
  return (
    <>
      <Field label={label} hint={hint}>
        <Input name={name} inputMode="decimal" required placeholder="0,00" defaultValue={amount?.replace('.', ',')} />
      </Field>
      <Field label="Devise">
        <Select name="currency" defaultValue={currency ?? 'CAD'}>
          {CURRENCIES.map((code) => (
            <option key={code}>{code}</option>
          ))}
        </Select>
      </Field>
    </>
  );
}

function initialFrequency(value?: Recurrence): string {
  if (!value) return '2'; // Chaque mois
  const index = FREQUENCIES.findIndex(
    ({ unit, count }) => unit === value.intervalUnit && count === value.intervalCount,
  );
  return index === -1 ? CUSTOM : String(index);
}

/** `once` : `true` propose « Une seule fois », `'selected'` le choisit d'emblée. */
export function FrequencyFields({ value, once = false }: { value?: Recurrence; once?: boolean | 'selected' }) {
  const [frequency, setFrequency] = useState(() => (once === 'selected' ? ONCE : initialFrequency(value)));
  return (
    <>
      <Field label="Fréquence" className={frequency === CUSTOM ? 'col-span-2' : undefined}>
        <Select name="frequency" value={frequency} onChange={(event) => setFrequency(event.target.value)}>
          {once && <option value={ONCE}>Une seule fois</option>}
          {FREQUENCIES.map(({ label }, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
          <option value={CUSTOM}>Autre fréquence</option>
        </Select>
      </Field>
      {frequency === CUSTOM && (
        <>
          <Field label="Tous les">
            <Input name="customCount" type="number" min={1} max={366} required defaultValue={value?.intervalCount ?? 1} />
          </Field>
          <Field label="Unité">
            <Select name="customUnit" defaultValue={value?.intervalUnit ?? 'MONTH'}>
              <Options labels={INTERVAL_UNITS} />
            </Select>
          </Field>
        </>
      )}
    </>
  );
}

/** Lit un formulaire en convertissant les champs de fréquence au format de l'API. */
export function readForm(form: HTMLFormElement): Record<string, unknown> {
  const { frequency, customCount, customUnit, ...fields } = Object.fromEntries(new FormData(form));
  if (frequency === undefined) return fields;
  if (frequency === ONCE) return { ...fields, intervalUnit: null, intervalCount: null };
  const preset = FREQUENCIES[Number(frequency)];
  return {
    ...fields,
    intervalUnit: preset?.unit ?? customUnit,
    intervalCount: preset?.count ?? Number(customCount),
  };
}

export function RecurringStatusFields({ item, dateLabel }: { item?: RecurringItem; dateLabel: string }) {
  const [status, setStatus] = useState(item?.status ?? 'ACTIVE');
  return (
    <>
      <Field label="Statut" className={HALF}>
        <Select name="status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
          <Options labels={RECURRING_STATUSES} />
        </Select>
      </Field>
      {status !== 'ENDED' && (
        <Field label={dateLabel} className={HALF}>
          <Input name="nextDate" type="date" required={status === 'ACTIVE'} defaultValue={item?.nextDate ?? ''} />
        </Field>
      )}
    </>
  );
}

interface PaidItem {
  paymentMethod: PaymentMethod | null;
  paymentLabel: string | null;
  cardId: string | null;
}

export function PaymentFields({ item }: { item?: PaidItem }) {
  const [method, setMethod] = useState(item?.paymentMethod ?? '');
  const { data } = useQuery(cardsQuery);
  // Une carte fermée reste proposée si elle est déjà choisie, sinon l'enregistrement la retirerait.
  const cards = data?.cards.filter(({ id, closed }) => !closed || id === item?.cardId) ?? [];
  return (
    <>
      <Field label="Moyen de paiement" className={HALF}>
        <Select name="paymentMethod" value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod | '')}>
          <option value="">Non précisé</option>
          <Options labels={PAYMENT_METHODS} />
        </Select>
      </Field>
      <Field label="Repère" hint="Par exemple « Visa perso ». Jamais de numéro." className={HALF}>
        <Input name="paymentLabel" maxLength={60} autoComplete="off" defaultValue={item?.paymentLabel ?? ''} />
      </Field>
      {method === 'CREDIT_CARD' && cards.length > 0 && (
        <Field
          label="Carte suivie"
          hint="L’achat s’ajoute au solde de la carte. Votre compte ne baisse qu’au paiement de la carte."
          className="col-span-2"
        >
          <Select name="cardId" defaultValue={item?.cardId ?? ''}>
            <option value="">Aucune</option>
            {cards.map((card) => (
              <option key={card.id} value={card.id}>
                {cardLabel(card)}
              </option>
            ))}
          </Select>
        </Field>
      )}
    </>
  );
}
