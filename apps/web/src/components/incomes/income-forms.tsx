import { EntityForm } from '@/components/entity-form';
import { AmountFields, ChoiceField, FrequencyFields, RecurringStatusFields } from '@/components/form-fields';
import { Field, Input, Textarea } from '@/components/ui/field';
import { localToday } from '@/lib/format';
import { AMOUNT_KINDS, INCOME_TYPES, type IncomeReceipt, type IncomeSource } from '@/lib/incomes';

export function IncomeSourceForm({ source, onDone }: { source?: IncomeSource; onDone: () => void }) {
  return (
    <EntityForm
      path="/incomes/sources"
      item={source}
      addLabel="Ajouter le revenu"
      deleteWarning="Les prochaines dates ne seront plus prévues. Les sommes déjà reçues restent dans l'historique."
      transform={({ variableAmount, ...fields }) => ({ ...fields, variableAmount: variableAmount === 'on' })}
      onDone={onDone}
    >
      <Field label="Nom" className="col-span-2">
        <Input name="name" required maxLength={120} autoComplete="off" defaultValue={source?.name} />
      </Field>
      <ChoiceField label="Type" name="type" labels={INCOME_TYPES} value={source?.type} />
      <Field label="Source" hint="Employeur ou organisme.">
        <Input name="payer" maxLength={120} autoComplete="off" defaultValue={source?.payer ?? ''} />
      </Field>
      <AmountFields label="Montant par versement" amount={source?.amount} currency={source?.currency} />
      <ChoiceField
        label="Ce montant est"
        name="amountKind"
        labels={AMOUNT_KINDS}
        value={source?.amountKind}
        hint="Net : ce qui arrive sur votre compte."
      />
      <FrequencyFields value={source} />
      <label className="col-span-2 flex items-start gap-3">
        <input
          type="checkbox"
          name="variableAmount"
          defaultChecked={source?.variableAmount}
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <span>
          <span className="block text-sm font-medium">Horaires variables</span>
          <span className="block text-[13px] text-muted-foreground">
            L’estimation suivra la moyenne de vos six derniers versements.
          </span>
        </span>
      </label>
      <RecurringStatusFields item={source} dateLabel="Prochain versement" />
      <Field label="Notes" className="col-span-2">
        <Textarea name="notes" maxLength={2000} defaultValue={source?.notes ?? ''} />
      </Field>
    </EntityForm>
  );
}

export function IncomeReceiptForm({ receipt, onDone }: { receipt?: IncomeReceipt; onDone: () => void }) {
  return (
    <EntityForm
      path="/incomes/receipts"
      item={receipt}
      addLabel="Ajouter la somme reçue"
      deleteWarning="Cette somme sera retirée de vos totaux. Une échéance déjà confirmée ne redevient pas à confirmer."
      onDone={onDone}
    >
      <Field label="Nom" className="col-span-2">
        <Input name="name" required maxLength={120} autoComplete="off" defaultValue={receipt?.name} />
      </Field>
      <AmountFields label="Montant reçu" amount={receipt?.amount} currency={receipt?.currency} />
      <ChoiceField label="Type" name="type" labels={INCOME_TYPES} value={receipt?.type} />
      <Field label="Date de réception">
        <Input name="receivedOn" type="date" required max={localToday()} defaultValue={receipt?.receivedOn ?? localToday()} />
      </Field>
      <Field label="Notes" className="col-span-2">
        <Textarea name="notes" maxLength={2000} defaultValue={receipt?.notes ?? ''} />
      </Field>
    </EntityForm>
  );
}
