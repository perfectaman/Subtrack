'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { BalanceChart } from '@/components/charts/balance-chart';
import { Figures, FigureText } from '@/components/figure';
import { LoadError } from '@/components/load-error';
import { simulationQuery, type Simulation } from '@/lib/commitments';
import { REPORTED_CATEGORIES } from '@/lib/expenses';
import { formatCad, formatDate, formatMonth } from '@/lib/format';
import { effectsOf } from '@/lib/simulation';

function Effects({ data }: { data: Simulation }) {
  const { overdraft, alreadyOverdrawn, newDeficits } = effectsOf(data);
  const planned = Number(data.plannedSavings);
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-input">
      {overdraft && (
        <li className="font-medium text-destructive">
          {alreadyOverdrawn
            ? `Le solde prévu descendait déjà à ${formatCad(alreadyOverdrawn.amount)}. Il descendrait à ${formatCad(overdraft.amount)} le ${formatDate(overdraft.date)}.`
            : `Le solde prévu passerait sous zéro : ${formatCad(overdraft.amount)} le ${formatDate(overdraft.date)}.`}
        </li>
      )}
      {newDeficits.length > 0 && (
        <li>
          Les dépenses dépassent les revenus {newDeficits.length === 1 ? 'un mois de plus' : `${newDeficits.length} mois de plus`} :{' '}
          {newDeficits.map(formatMonth).join(', ')}.
        </li>
      )}
      {data.limitsExceeded.map(({ category, limit, remaining }) => (
        <li key={category}>
          La limite de {formatCad(limit ?? 0)} en {REPORTED_CATEGORIES[category].toLowerCase()} serait dépassée de{' '}
          {formatCad(-Number(remaining))} au pire mois.
        </li>
      ))}
      {data.hasIncome && Number(data.after.savingsCapacity) < planned && Number(data.before.savingsCapacity) >= planned && (
        <li>
          Votre capacité d’épargne ne couvrirait plus les {formatCad(planned)} que vous prévoyez de verser chaque mois à vos objectifs.
        </li>
      )}
      {Number(data.coveredByLimits) > 0 && (
        <li>
          {formatCad(data.coveredByLimits)} étaient déjà prévus par vos limites de budget : le reste s’ajoute à vos dépenses.
        </li>
      )}
      {!overdraft && data.after.lowest && data.hasIncome && <li>Le solde prévu reste positif sur toute la période.</li>}
      {!data.after.lowest && (
        <li>
          <Link href="/budget?ouvert=solde" className="text-primary underline underline-offset-4">
            Indiquez le solde de votre compte
          </Link>{' '}
          pour savoir s’il passerait sous zéro.
        </li>
      )}
      {!data.hasIncome && (
        <li>
          <Link href="/revenus?ouvert=nouveau" className="text-primary underline underline-offset-4">
            Ajoutez votre revenu
          </Link>{' '}
          pour connaître l’effet sur votre capacité d’épargne.
        </li>
      )}
      {data.excludedCount > 0 && <li>Les engagements qui ne sont pas en dollars canadiens ne sont pas simulés.</li>}
    </ul>
  );
}

export function SimulationResult({ ids }: { ids: string[] }) {
  const { data, error, refetch } = useQuery({ ...simulationQuery(ids), placeholderData: keepPreviousData });
  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : null;
  const { before, after, cost, hasIncome } = data;
  const lastBefore = before.months.at(-1)?.endBalance;
  const lastAfter = after.months.at(-1)?.endBalance;

  return (
    <section aria-live="polite">
      <h2 className="mb-1">Effet sur vos 12 prochains mois</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {ids.length === 1 ? 'Un engagement simulé' : `${ids.length} engagements simulés`}. Rien n’est encore compté dans vos prévisions.
      </p>
      <Figures className="sm:grid-cols-3">
        <FigureText label="Coût total" value={formatCad(cost)} note="Mois en cours et 12 mois suivants" />
        <FigureText
          label="Capacité d’épargne par mois"
          value={hasIncome ? formatCad(after.savingsCapacity) : '—'}
          note={hasIncome ? `Au lieu de ${formatCad(before.savingsCapacity)}` : 'Demande un revenu récurrent'}
        />
        <FigureText
          label="Solde au bout de 12 mois"
          value={lastAfter ? formatCad(lastAfter) : '—'}
          note={lastBefore ? `Au lieu de ${formatCad(lastBefore)}` : 'Demande un solde de départ'}
        />
      </Figures>
      <div className="mt-4">
        <Effects data={data} />
      </div>
      {after.lowest && (
        <div className="mt-5">
          <BalanceChart
            title="Solde prévu"
            description="À la fin de chaque mois, avec et sans les engagements simulés"
            months={before.months}
            simulated={after.months}
          />
        </div>
      )}
    </section>
  );
}
