import { EntityForm } from '@/components/entity-form';
import { ChoiceField } from '@/components/form-fields';
import { Field, Input, Textarea } from '@/components/ui/field';
import { GOAL_KINDS, type Goal } from '@/lib/savings';

const amount = { inputMode: 'decimal', placeholder: '0,00', autoComplete: 'off' } as const;
const decimal = (value?: string | null) => value?.replace('.', ',') ?? '';

export function GoalForm({ goal, onDone }: { goal?: Goal; onDone: () => void }) {
  return (
    <EntityForm
      path="/savings/goals"
      item={goal}
      addLabel="Ajouter l’objectif"
      deleteWarning="Ses versements seront effacés et reviendront dans le solde estimé de votre compte. Pour garder l’historique, terminez plutôt l’objectif."
      onDone={onDone}
    >
      <Field label="Nom" className="col-span-2">
        <Input name="name" required maxLength={120} autoComplete="off" defaultValue={goal?.name} />
      </Field>
      <ChoiceField label="Type" name="kind" labels={GOAL_KINDS} value={goal?.kind} />
      <Field label="Montant cible (CAD)">
        <Input name="target" required {...amount} defaultValue={decimal(goal?.target)} />
      </Field>
      <Field
        label={goal ? 'Épargné au départ (CAD)' : 'Déjà épargné (CAD)'}
        hint="Avant vos versements dans SubTrack. Le solde de votre compte ne change pas."
        className="col-span-2"
      >
        <Input name="initialAmount" {...amount} defaultValue={decimal(goal?.initialAmount)} />
      </Field>
      <Field label="Date limite" hint="Facultative.">
        <Input name="deadline" type="date" defaultValue={goal?.deadline ?? ''} />
      </Field>
      <Field label="Versement par mois (CAD)" hint="Facultatif. Compté dans vos prévisions.">
        <Input name="monthlyContribution" {...amount} defaultValue={decimal(goal?.monthlyContribution)} />
      </Field>
      <Field label="Notes" className="col-span-2">
        <Textarea name="notes" maxLength={2000} defaultValue={goal?.notes ?? ''} />
      </Field>
    </EntityForm>
  );
}
