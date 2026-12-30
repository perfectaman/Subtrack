'use client';

import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Figures, FigureText } from '@/components/figure';
import { Options } from '@/components/form-fields';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select } from '@/components/ui/field';
import { api } from '@/lib/api';
import { formatCad, formatDate, localToday } from '@/lib/format';
import { goalQuery, outlookText, type GoalDetails as Details } from '@/lib/savings';
import { useSave } from '@/lib/use-save';
import { GoalForm } from './goal-form';
import { GoalBadge, GoalBar } from './goal-row';

const MOVEMENT_TYPES = { DEPOSIT: 'Versement', WITHDRAWAL: 'Retrait' };

function MovementForm({ goal }: { goal: Details }) {
  const add = useSave(
    (body: object) => api<void>(`/savings/goals/${goal.id}/movements`, { method: 'POST', body }),
    () => toast.success('Mouvement enregistré'),
  );
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    add.mutate(Object.fromEntries(new FormData(form)), { onSuccess: () => form.reset() });
  };
  return (
    <form onSubmit={onSubmit} className="mt-3 space-y-3 rounded-md bg-muted p-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Field label="Mouvement" className="col-span-2 sm:col-span-1">
          <Select name="type">
            <Options labels={MOVEMENT_TYPES} />
          </Select>
        </Field>
        <Field label="Montant (CAD)">
          <Input name="amount" inputMode="decimal" required placeholder="0,00" autoComplete="off" />
        </Field>
        <Field label="Date">
          <Input name="movedOn" type="date" required max={localToday()} defaultValue={localToday()} />
        </Field>
      </div>
      <p className="text-[13px] text-muted-foreground">
        Un versement est retiré du solde estimé de votre compte, un retrait y revient. Ni l’un ni l’autre n’est une dépense.
      </p>
      <FormError error={add.error} />
      <Button type="submit" size="sm" disabled={add.isPending}>
        Enregistrer
      </Button>
    </form>
  );
}

function Movements({ goal }: { goal: Details }) {
  const remove = useSave(
    (id: string) => api<void>(`/savings/goals/${goal.id}/movements/${id}`, { method: 'DELETE' }),
    () => toast.success('Mouvement retiré'),
  );
  return (
    <section className="mt-7">
      <h2>Versements et retraits</h2>
      {!goal.closed && <MovementForm goal={goal} />}
      <div className="mt-3 empty:hidden">
        <FormError error={remove.error} />
      </div>
      {goal.movements.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Aucun mouvement enregistré.</p>
      ) : (
        <ul className="mt-3 divide-y border-y">
          {goal.movements.map(({ id, amount, movedOn }) => (
            <li key={id} className="flex items-center gap-3 py-1 text-sm">
              <span className="flex-1">
                {Number(amount) < 0 ? 'Retrait' : 'Versement'} du {formatDate(movedOn)}
              </span>
              <span className="font-medium tabular-nums">{formatCad(amount)}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Effacer le mouvement du ${formatDate(movedOn)}`}
                title="Effacer ce mouvement"
                disabled={remove.isPending}
                onClick={() => remove.mutate(id)}
              >
                <Trash2 className="text-muted-foreground" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function GoalDetails({ id, onDone }: { id: string; onDone: () => void }) {
  const [editing, setEditing] = useState(false);
  const { data: goal, error, refetch } = useQuery(goalQuery(id));
  const toggleClosed = useSave(
    (closed: boolean) => api<void>(`/savings/goals/${id}/${closed ? 'close' : 'reopen'}`, { method: 'POST' }),
    () => toast.success(goal?.closed ? 'Objectif rouvert' : 'Objectif terminé'),
  );
  if (!goal) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : null;
  if (editing) return <GoalForm goal={goal} onDone={onDone} />;

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 tabular-nums">
        <span>
          <span className="text-[1.625rem] leading-tight font-semibold tracking-tight">{formatCad(goal.saved)}</span> sur{' '}
          {formatCad(goal.target)}
        </span>
        <span className="text-muted-foreground">{goal.percent} %</span>
      </div>
      <GoalBar goal={goal} />
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        {outlookText(goal)}
        <GoalBadge goal={goal} />
      </p>

      {!goal.closed && goal.requiredMonthly && goal.requiredWeekly && goal.deadline && (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold">Pour atteindre l’objectif d’ici le {formatDate(goal.deadline)}</h3>
          <Figures className="grid-cols-2">
            <FigureText label="Par mois" value={formatCad(goal.requiredMonthly)} />
            <FigureText label="Ou par semaine" value={formatCad(goal.requiredWeekly)} />
          </Figures>
          <p className="mt-2 text-[13px] text-muted-foreground">
            {goal.monthlyContribution
              ? `Vous prévoyez ${formatCad(goal.monthlyContribution)} par mois.`
              : 'Aucun versement n’est prévu : vos prévisions n’en tiennent pas compte.'}
          </p>
        </div>
      )}
      {goal.notes && <p className="mt-5 text-sm whitespace-pre-wrap">{goal.notes}</p>}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          Modifier l’objectif
        </Button>
        <Button variant="ghost" size="sm" disabled={toggleClosed.isPending} onClick={() => toggleClosed.mutate(!goal.closed)}>
          {goal.closed ? 'Rouvrir l’objectif' : 'Terminer l’objectif'}
        </Button>
      </div>
      <FormError error={toggleClosed.error} />
      <Movements goal={goal} />
    </>
  );
}
