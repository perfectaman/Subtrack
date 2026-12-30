'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/field';
import { api } from '@/lib/api';
import { formatDays, safetySimulationQuery, type Autonomy, type Safety } from '@/lib/safety';
import { useSave } from '@/lib/use-save';
import { AutonomyFigures } from './autonomy';

/** Une saisie vide ou à moitié tapée vaut zéro : le calcul suit la frappe sans afficher d'erreur. */
const amountOf = (text: string) => {
  const value = text.replace(/\s/g, '').replace(',', '.').replace(/^[−–]/, '-');
  return /^-?\d{1,8}(\.\d{1,2})?$/.test(value) ? value : '0';
};

function difference(before: Autonomy | undefined, after: Autonomy | undefined): string | null {
  if (before?.days == null || after?.days == null) return null;
  const change = after.days - before.days;
  if (change === 0) return 'Aucun changement avec les dépenses essentielles.';
  return `${formatDays(Math.abs(change))} de ${change > 0 ? 'plus' : 'moins'} avec les dépenses essentielles.`;
}

export function Simulator({ safety }: { safety: Safety }) {
  const { variableReduction, notApplicable, scenarios } = safety;
  const [cash, setCash] = useState('');
  const [monthly, setMonthly] = useState('');
  const [reduction, setReduction] = useState(variableReduction);
  const { data, error } = useQuery({
    ...safetySimulationQuery({ cash: amountOf(cash), monthly: amountOf(monthly), reduction }),
    placeholderData: keepPreviousData,
  });
  const save = useSave(
    () => api<void>('/safety/settings', { method: 'PUT', body: { variableReduction: reduction, notApplicable } }),
    () => toast.success('Réduction enregistrée'),
  );
  const change = difference(scenarios[0], data?.[0]);

  return (
    <section>
      <h2 className="mb-1">Et si ma situation changeait ?</h2>
      <p className="mb-3 text-sm text-muted-foreground">Rien n’est enregistré. Un montant négatif retire au lieu d’ajouter.</p>
      <div className="grid grid-cols-2 gap-4 rounded-t-lg border border-b-0 bg-card px-5 py-4 sm:grid-cols-3">
        <Field label="Argent disponible en plus (CAD)">
          <Input value={cash} placeholder="0,00" autoComplete="off" onChange={(event) => setCash(event.target.value)} />
        </Field>
        <Field label="Dépenses par mois en plus (CAD)">
          <Input value={monthly} placeholder="0,00" autoComplete="off" onChange={(event) => setMonthly(event.target.value)} />
        </Field>
        <Field label={`Dépenses variables réduites de ${reduction} %`} className="col-span-2 sm:col-span-1">
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            value={reduction}
            onChange={(event) => setReduction(Number(event.target.value))}
            className="h-10 w-full accent-primary sm:h-9"
          />
        </Field>
        {reduction !== variableReduction && (
          <Button type="button" variant="outline" size="sm" className="col-span-2 justify-self-start sm:col-span-3" disabled={save.isPending} onClick={() => save.mutate()}>
            Garder {reduction} % comme réglage
          </Button>
        )}
        <div className="col-span-2 empty:hidden sm:col-span-3">
          <FormError error={error ?? save.error} />
        </div>
      </div>
      <div aria-live="polite" className="[&_dl]:rounded-t-none">
        {data && <AutonomyFigures scenarios={data} reduction={reduction} />}
        {change && (cash || monthly) && <p className="mt-2 text-sm">{change}</p>}
      </div>
    </section>
  );
}
