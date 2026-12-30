'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Options } from '@/components/form-fields';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select } from '@/components/ui/field';
import { api } from '@/lib/api';
import type { BudgetCategory, Forecast, ReportedCategory } from '@/lib/budget';
import { REPORTED_CATEGORIES } from '@/lib/expenses';
import { localToday } from '@/lib/format';
import { useSave } from '@/lib/use-save';

const REMOVE = 'text-destructive hover:bg-destructive/5 hover:text-destructive';

export function LimitForm({
  initial,
  categories,
  onDone,
}: {
  /** Catégorie ouverte depuis la liste. Sinon, l'utilisateur choisit. */
  initial?: ReportedCategory;
  categories: BudgetCategory[];
  onDone: () => void;
}) {
  const [category, setCategory] = useState<ReportedCategory | ''>(initial ?? '');
  const current = categories.find((row) => row.category === category)?.limit;
  const path = `/budget/limits/${category}`;
  const done = (message: string) => () => {
    toast.success(message);
    onDone();
  };
  const save = useSave((body: object) => api<void>(path, { method: 'PUT', body }), done('Limite enregistrée'));
  const remove = useSave(() => api<void>(path, { method: 'DELETE' }), done('Limite retirée'));
  const pending = save.isPending || remove.isPending;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate({ amount: new FormData(event.currentTarget).get('amount') });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {!initial && (
        <Field label="Catégorie">
          <Select required value={category} onChange={(event) => setCategory(event.target.value as ReportedCategory)}>
            <option value="" disabled>
              Choisir
            </option>
            <Options labels={REPORTED_CATEGORIES} />
          </Select>
        </Field>
      )}
      <Field
        label="Limite par mois (CAD)"
        hint="Elle s'applique à tous les mois et compte comme une dépense prévue dans vos prévisions."
      >
        <Input
          key={category}
          name="amount"
          inputMode="decimal"
          required
          placeholder="0,00"
          defaultValue={current?.replace('.', ',') ?? ''}
        />
      </Field>
      <FormError error={save.error ?? remove.error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          Enregistrer la limite
        </Button>
        {current && (
          <Button type="button" variant="ghost" className={REMOVE} disabled={pending} onClick={() => remove.mutate()}>
            Retirer la limite
          </Button>
        )}
      </div>
    </form>
  );
}

export function BalanceForm({ balance, onDone }: { balance: Forecast['balance']; onDone: () => void }) {
  const done = (message: string) => () => {
    toast.success(message);
    onDone();
  };
  const save = useSave((body: object) => api<void>('/budget/balance', { method: 'PUT', body }), done('Solde enregistré'));
  const remove = useSave(() => api<void>('/budget/balance', { method: 'DELETE' }), done('Solde retiré'));
  const pending = save.isPending || remove.isPending;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Solde du compte (CAD)" hint="Un découvert s'écrit avec un moins.">
          <Input name="amount" required placeholder="0,00" autoComplete="off" />
        </Field>
        <Field label="À la date du">
          <Input name="asOf" type="date" required max={localToday()} defaultValue={localToday()} />
        </Field>
      </div>
      <p className="text-[13px] text-muted-foreground">
        Relevez votre compte courant, sans votre épargne. SubTrack ajoute ensuite les revenus, puis retire les dépenses et les versements
        d’épargne que vous enregistrez. Un achat lié à une carte suivie n’est retiré
        qu’au paiement de la carte. Sans carte suivie, il est retiré à sa date.
      </p>
      <FormError error={save.error ?? remove.error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          Enregistrer le solde
        </Button>
        {balance && (
          <Button type="button" variant="ghost" className={REMOVE} disabled={pending} onClick={() => remove.mutate()}>
            Retirer le solde
          </Button>
        )}
      </div>
    </form>
  );
}
