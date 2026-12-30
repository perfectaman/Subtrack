'use client';

import { useState } from 'react';
import { EntityForm } from '@/components/entity-form';
import { Options } from '@/components/form-fields';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { cardLabel, PAYMENT_MODES, type Card } from '@/lib/cards';
import { localToday } from '@/lib/format';

const amount = { inputMode: 'decimal', placeholder: '0,00', autoComplete: 'off' } as const;
const decimal = (value?: string | null) => value?.replace('.', ',') ?? '';

export function CardForm({ card, onDone }: { card?: Card; onDone: () => void }) {
  const [mode, setMode] = useState<string>(card?.paymentMode ?? '');
  return (
    <EntityForm
      path="/cards"
      item={card && { id: card.id, name: cardLabel(card) }}
      addLabel="Ajouter la carte"
      deleteWarning="Ses paiements seront effacés et ses achats reviendront dans le calcul du solde de votre compte. Pour garder l’historique, fermez plutôt la carte."
      transform={(fields) => ({ ...fields, statementDay: fields.statementDay ? Number(fields.statementDay) : null })}
      onDone={onDone}
    >
      <Field label="Banque">
        <Input name="bank" required maxLength={60} autoComplete="off" defaultValue={card?.bank} />
      </Field>
      <Field label="Nom de la carte" hint="Par exemple « Visa perso ». Jamais de numéro.">
        <Input name="name" required maxLength={60} autoComplete="off" defaultValue={card?.name} />
      </Field>
      <Field label="Limite de crédit (CAD)">
        <Input name="limit" required {...amount} defaultValue={decimal(card?.limit)} />
      </Field>
      <Field label="Taux annuel (%)" hint="Celui des achats, sur votre relevé.">
        <Input name="annualRate" required {...amount} placeholder="19,99" defaultValue={decimal(card?.annualRate)} />
      </Field>
      {!card && (
        <>
          <Field label="Solde dû (CAD)" hint="Ce que vous devez aujourd’hui.">
            <Input name="balance" required placeholder="0,00" autoComplete="off" />
          </Field>
          <Field label="À la date du">
            <Input name="asOf" type="date" required max={localToday()} defaultValue={localToday()} />
          </Field>
        </>
      )}
      <Field label="Paiement minimum (CAD)" hint="Par mois, sur votre relevé.">
        <Input name="minimumPayment" required {...amount} defaultValue={decimal(card?.minimumPayment)} />
      </Field>
      <Field label="Je paie chaque mois">
        <Select name="paymentMode" required value={mode} onChange={(event) => setMode(event.target.value)}>
          <option value="" disabled>
            Choisir
          </option>
          <Options labels={PAYMENT_MODES} />
        </Select>
      </Field>
      {mode === 'FIXED' && (
        <Field label="Montant payé par mois (CAD)" className="col-span-2">
          <Input name="fixedPayment" required {...amount} defaultValue={decimal(card?.fixedPayment)} />
        </Field>
      )}
      <Field label="Prochaine échéance" hint="Elle revient ensuite chaque mois.">
        <Input name="nextDueDate" type="date" required defaultValue={card?.nextDueDate} />
      </Field>
      <Field label="Jour du relevé" hint="Facultatif, de 1 à 31.">
        <Input name="statementDay" type="number" min={1} max={31} defaultValue={card?.statementDay ?? ''} />
      </Field>
      <Field label="Notes" className="col-span-2">
        <Textarea name="notes" maxLength={2000} defaultValue={card?.notes ?? ''} />
      </Field>
      {!card && (
        <p className="col-span-2 text-[13px] text-muted-foreground">
          Si vous aviez créé une dépense récurrente pour payer cette carte, supprimez-la : le paiement serait compté deux fois.
        </p>
      )}
    </EntityForm>
  );
}
