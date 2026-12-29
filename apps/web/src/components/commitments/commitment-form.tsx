import { EntityForm } from '@/components/entity-form';
import { AmountFields, ChoiceField, FrequencyFields } from '@/components/form-fields';
import { Field, Input, Textarea } from '@/components/ui/field';
import type { Commitment } from '@/lib/commitments';
import { REPORTED_CATEGORIES } from '@/lib/expenses';

export function CommitmentForm({ commitment, onDone }: { commitment?: Commitment; onDone: () => void }) {
  const { intervalUnit, intervalCount } = commitment ?? {};
  const recurrence = intervalUnit && intervalCount ? { intervalUnit, intervalCount } : undefined;
  return (
    <EntityForm
      path="/commitments"
      item={commitment}
      addLabel="Ajouter et simuler"
      deleteWarning="Il disparaîtra de vos simulations et de vos prévisions. Vos dépenses réelles ne changent pas."
      onDone={onDone}
    >
      <Field label="Nom" className="col-span-2">
        <Input name="name" required maxLength={120} autoComplete="off" defaultValue={commitment?.name} />
      </Field>
      <AmountFields label="Montant" hint="Par échéance, taxes incluses." amount={commitment?.amount} currency={commitment?.currency} />
      <ChoiceField label="Catégorie" name="category" labels={REPORTED_CATEGORIES} value={commitment?.category} />
      <FrequencyFields value={recurrence} once={commitment && !recurrence ? 'selected' : true} />
      <Field label={recurrence ? 'Première échéance' : 'Date prévue'} className="col-span-2 sm:col-span-1">
        <Input name="plannedOn" type="date" required defaultValue={commitment?.plannedOn} />
      </Field>
      <Field label="Description" className="col-span-2">
        <Textarea name="description" maxLength={2000} defaultValue={commitment?.description ?? ''} />
      </Field>
    </EntityForm>
  );
}
