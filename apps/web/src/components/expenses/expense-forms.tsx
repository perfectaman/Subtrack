import { EntityForm } from '@/components/entity-form';
import { AmountFields, ChoiceField, FrequencyFields, PaymentFields, RecurringStatusFields } from '@/components/form-fields';
import { Field, Input, Textarea } from '@/components/ui/field';
import { EXPENSE_CATEGORIES, EXPENSE_NATURES, type Expense, type RecurringExpense } from '@/lib/expenses';
import { localToday } from '@/lib/format';

function SharedFields({ item }: { item?: Expense | RecurringExpense }) {
  return (
    <>
      <Field label="Nom" className="col-span-2">
        <Input name="name" required maxLength={120} autoComplete="off" defaultValue={item?.name} />
      </Field>
      <AmountFields label="Montant" amount={item?.amount} currency={item?.currency} />
      <ChoiceField label="Catégorie" name="category" labels={EXPENSE_CATEGORIES} value={item?.category} />
      <ChoiceField
        label="Nature"
        name="nature"
        labels={EXPENSE_NATURES}
        value={item?.nature}
        hint="Fixe : montant connu d'avance."
      />
    </>
  );
}

function EndFields({ item }: { item?: Expense | RecurringExpense }) {
  return (
    <>
      <PaymentFields method={item?.paymentMethod} label={item?.paymentLabel} />
      <Field label="Notes" className="col-span-2">
        <Textarea name="notes" maxLength={2000} defaultValue={item?.notes ?? ''} />
      </Field>
    </>
  );
}

export function RecurringExpenseForm({ recurring, onDone }: { recurring?: RecurringExpense; onDone: () => void }) {
  return (
    <EntityForm
      path="/expenses/recurring"
      item={recurring}
      addLabel="Ajouter la dépense récurrente"
      deleteWarning="Les prochaines échéances ne seront plus prévues. Les dépenses déjà confirmées restent dans l'historique."
      onDone={onDone}
    >
      <SharedFields item={recurring} />
      <FrequencyFields value={recurring} />
      <RecurringStatusFields item={recurring} dateLabel="Prochaine échéance" />
      <EndFields item={recurring} />
    </EntityForm>
  );
}

export function ExpenseForm({ expense, onDone }: { expense?: Expense; onDone: () => void }) {
  return (
    <EntityForm
      path="/expenses"
      item={expense}
      addLabel="Ajouter la dépense"
      deleteWarning="Cette dépense sera retirée de vos totaux. Une échéance déjà confirmée ne redevient pas à confirmer."
      onDone={onDone}
    >
      <SharedFields item={expense} />
      <Field label="Date" className="col-span-2 sm:col-span-1">
        <Input name="spentOn" type="date" required max={localToday()} defaultValue={expense?.spentOn ?? localToday()} />
      </Field>
      <EndFields item={expense} />
    </EntityForm>
  );
}
