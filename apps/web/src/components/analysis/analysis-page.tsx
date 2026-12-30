'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ForecastNotices } from '@/components/budget/forecast-notices';
import { CashflowChart } from '@/components/charts/cashflow-chart';
import { LoadError } from '@/components/load-error';
import { analysisQuery, type Analysis } from '@/lib/analysis';
import { forecastQuery, type Forecast } from '@/lib/budget';
import { REPORTED_CATEGORIES } from '@/lib/expenses';
import { formatCad, formatMonth, formatShortDate } from '@/lib/format';
import { autonomyText, safetyQuery, type Safety } from '@/lib/safety';
import { USAGES } from '@/lib/subscriptions';
import { cn } from '@/lib/utils';

const TOP = 5;

function Answer({
  question,
  value,
  className,
  children,
}: {
  question: string;
  value?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('rounded-lg border bg-card px-5 py-4', className)}>
      <h2>{question}</h2>
      {value && <p className="mt-1.5 text-[1.625rem] leading-tight font-semibold tracking-tight tabular-nums">{value}</p>}
      <div className="mt-1.5 space-y-2 text-sm text-muted-foreground">{children}</div>
    </section>
  );
}

function Rows({ rows }: { rows: { id: string; label: ReactNode; note?: string; amount: string }[] }) {
  return (
    <ul className="divide-y text-foreground">
      {rows.map(({ id, label, note, amount }) => (
        <li key={id} className="flex items-baseline gap-3 py-1.5">
          <span className="min-w-0 flex-1">
            {label}
            {note && <span className="block text-[13px] text-muted-foreground">{note}</span>}
          </span>
          <span className="whitespace-nowrap tabular-nums">{amount}</span>
        </li>
      ))}
    </ul>
  );
}

const subscriptionLink = ({ id, name }: { id: string; name: string }) => (
  <Link href={`/abonnements?ouvert=${id}`} className="font-medium underline-offset-4 hover:underline">
    {name}
  </Link>
);

function Reductions({ analysis: { subscriptions, rising, history } }: { analysis: Analysis }) {
  const unused = subscriptions.filter(({ usage }) => usage === 'UNUSED' || usage === 'RARELY_USED');
  const annual = unused.reduce((total, item) => total + Number(item.annual), 0);
  const lastMonth = history.at(-2)?.month;
  return (
    <Answer question="Quelles dépenses puis-je réduire ?" className="lg:col-span-2">
      {unused.length > 0 ? (
        <>
          <p>Vous dites peu ou pas utiliser ces abonnements. Ils coûtent {formatCad(annual)} par an.</p>
          <Rows
            rows={unused.map((item) => ({
              id: item.id,
              label: subscriptionLink(item),
              note: USAGES[item.usage],
              amount: `${formatCad(item.annual)} par an`,
            }))}
          />
        </>
      ) : (
        <p>Aucun abonnement n’est marqué comme peu utilisé. Vous pouvez préciser l’utilisation de chacun dans sa fiche.</p>
      )}
      {rising === null ? (
        <p>La comparaison par catégorie demande quatre mois complets de dépenses enregistrées.</p>
      ) : rising.length === 0 ? (
        <p>Aucune catégorie n’a augmenté le mois dernier.</p>
      ) : (
        <>
          <p>En hausse en {lastMonth && formatMonth(lastMonth)}, par rapport à la moyenne des trois mois précédents :</p>
          <Rows
            rows={rising.slice(0, TOP).map(({ category, lastMonth: amount, average }) => ({
              id: category,
              label: REPORTED_CATEGORIES[category],
              note: `${formatCad(average)} en moyenne`,
              amount: formatCad(amount),
            }))}
          />
        </>
      )}
    </Answer>
  );
}

function Answers({ analysis, forecast, safety }: { analysis: Analysis; forecast: Forecast; safety: Safety }) {
  const [essential] = safety.scenarios;
  const autonomy = essential && autonomyText(essential);
  const [current, next] = forecast.months;
  const { subscriptions, irregularBills, monthlySetAside } = analysis;
  if (!current || !next) return null;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Answer question="Combien me reste-t-il après mes dépenses ?" value={forecast.hasIncome ? formatCad(current.net) : undefined}>
        <p>
          {forecast.hasIncome
            ? `Prévu pour ${formatMonth(current.month)} : ${formatCad(current.income)} de revenus moins ${formatCad(current.spending)} de dépenses, réel et prévu compris.`
            : 'Il faut un revenu net récurrent pour répondre.'}
        </p>
      </Answer>
      <Answer question="Combien puis-je épargner chaque mois ?" value={forecast.hasIncome ? formatCad(forecast.savingsCapacity) : undefined}>
        <p>
          {!forecast.hasIncome
            ? 'Il faut un revenu net récurrent pour répondre.'
            : Number(forecast.savingsCapacity) > 0
              ? 'Moyenne des 12 prochains mois, une fois payées les échéances et les limites de budget.'
              : 'Vos dépenses prévues atteignent ou dépassent vos revenus sur les 12 prochains mois.'}
        </p>
        <p>
          {Number(forecast.plannedSavings) > 0 && `Vos objectifs prévoient ${formatCad(forecast.plannedSavings)} de versements par mois. `}
          <Link href="/epargne" className="font-medium text-primary underline underline-offset-4">
            Voir vos objectifs
          </Link>
        </p>
      </Answer>
      <Answer question="Combien vais-je dépenser le mois prochain ?" value={formatCad(next.spending)}>
        <p>Échéances prévues et limites de budget de {formatMonth(next.month)}. Une dépense sans échéance ni limite n’y figure pas.</p>
      </Answer>
      <Answer question="Combien de temps puis-je tenir sans salaire ?" value={autonomy?.value}>
        <p>{autonomy?.note}. Calculé avec vos seules dépenses essentielles.</p>
        <p>
          <Link href="/securite" className="font-medium text-primary underline underline-offset-4">
            Voir le calcul et les autres scénarios
          </Link>
        </p>
      </Answer>
      <Answer question="Puis-je me permettre un nouvel abonnement ?">
        <p>Entrez son prix et sa date : la simulation compare votre épargne et votre solde avec et sans lui.</p>
        <p>
          <Link href="/a-venir?ouvert=nouveau" className="font-medium text-primary underline underline-offset-4">
            Simuler un engagement
          </Link>
        </p>
      </Answer>
      <Answer
        question="Combien mettre de côté pour les factures à venir ?"
        value={irregularBills.length ? `${formatCad(monthlySetAside)} par mois` : undefined}
      >
        {irregularBills.length === 0 ? (
          <p>Aucune facture trimestrielle, annuelle ou exceptionnelle n’est prévue sur 12 mois.</p>
        ) : (
          <>
            <p>De quoi couvrir les échéances des 12 prochains mois qui ne reviennent pas chaque mois.</p>
            <Rows
              rows={irregularBills.map(({ kind, id, name, date, total }) => ({
                id: `${kind}${id}`,
                label: name,
                note: `Prochaine échéance le ${formatShortDate(date)}`,
                amount: formatCad(total),
              }))}
            />
          </>
        )}
      </Answer>
      <Answer question="Quels abonnements me coûtent le plus cher ?">
        {subscriptions.length === 0 ? (
          <p>Aucun abonnement actif en dollars canadiens.</p>
        ) : (
          <Rows
            rows={subscriptions.slice(0, TOP).map((item) => ({
              id: item.id,
              label: subscriptionLink(item),
              note: `${formatCad(item.annual)} par an`,
              amount: `${formatCad(item.monthly)} par mois`,
            }))}
          />
        )}
      </Answer>
      <Reductions analysis={analysis} />
    </div>
  );
}

export function AnalysisPage() {
  const analysis = useQuery(analysisQuery);
  const forecast = useQuery(forecastQuery);
  const safety = useQuery(safetyQuery);
  const error = analysis.error ?? forecast.error ?? safety.error;
  if (!analysis.data || !forecast.data || !safety.data) {
    return error ? <LoadError error={error} onRetry={() => void Promise.all([analysis.refetch(), forecast.refetch(), safety.refetch()])} /> : null;
  }

  return (
    <>
      <h1>Analyses</h1>
      <p className="mt-1 text-muted-foreground">Calculées à partir de ce que vous avez enregistré, en dollars canadiens.</p>
      <div className="mt-6 space-y-8">
        <ForecastNotices forecast={forecast.data} />
        <Answers analysis={analysis.data} forecast={forecast.data} safety={safety.data} />
        <CashflowChart
          title="Revenus et dépenses réels"
          description="Montants enregistrés des six derniers mois, mois en cours compris"
          months={analysis.data.history.map(({ month, received, spent }) => ({ month, income: received, spending: spent }))}
        />
      </div>
    </>
  );
}
