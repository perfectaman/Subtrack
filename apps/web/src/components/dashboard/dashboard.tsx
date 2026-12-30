'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { formatPercent, UtilizationBadge } from '@/components/cards/utilization';
import { CategoryBreakdown } from '@/components/category-breakdown';
import { LimitBadge } from '@/components/budget/limit-row';
import { Figure, Figures, FigureText } from '@/components/figure';
import { LoadError } from '@/components/load-error';
import { GoalRow, SavingsFigures } from '@/components/savings/goal-row';
import { SettleDue } from '@/components/settle-due';
import { Button } from '@/components/ui/button';
import { dashboardQuery, type DashboardData } from '@/lib/dashboard';
import { REPORTED_CATEGORIES } from '@/lib/expenses';
import { expectedNote, formatCad, formatDate, formatMoney, formatMonth, formatTotals } from '@/lib/format';
import { autonomyText, formatMonths } from '@/lib/safety';
import { CATEGORIES } from '@/lib/subscriptions';
import { ForecastChart } from './forecast-chart';
import { PaymentRibbon } from './payment-ribbon';

const SHOWN_GOALS = 3;
const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

function MonthFigures({ data: { month, today } }: { data: DashboardData }) {
  return (
    <section>
      <h2 className="mb-3 first-letter:uppercase">{formatMonth(today.slice(0, 7))}</h2>
      <Figures className="sm:grid-cols-3">
        <Figure label="Revenus reçus" totals={month.received} note={`Encore prévu : ${formatTotals(month.incomeExpected)}`} />
        <Figure label="Dépenses" totals={month.spent} note={expectedNote(month.spendingExpected, month.reserved)} />
        <Figure
          label="Revenus moins dépenses"
          totals={month.balance}
          note={`Prévu à la fin du mois : ${formatTotals(month.projectedBalance)}`}
        />
      </Figures>
    </section>
  );
}

function BudgetFigures({ data: { budget } }: { data: DashboardData }) {
  const { estimatedBalance, monthEndBalance, savingsCapacity, plannedSavings, alerts } = budget;
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2>Budget</h2>
        <Link href="/budget" className="text-sm text-primary underline-offset-4 hover:underline">
          Voir le budget
        </Link>
      </div>
      <Figures className="sm:grid-cols-3">
        <FigureText
          label="Solde estimé"
          value={estimatedBalance ? formatCad(estimatedBalance) : 'Non renseigné'}
          note={
            estimatedBalance ? (
              'D’après le dernier solde relevé'
            ) : (
              <Link href="/budget?ouvert=solde" className="text-primary underline-offset-4 hover:underline">
                Indiquer le solde du compte
              </Link>
            )
          }
        />
        <FigureText
          label="Solde prévu à la fin du mois"
          value={monthEndBalance ? formatCad(monthEndBalance) : '—'}
          note={Number(plannedSavings) ? 'Échéances, limites et épargne prévue comprises' : 'Échéances et limites comprises'}
        />
        <FigureText
          label="Capacité d’épargne par mois"
          value={savingsCapacity ? formatCad(savingsCapacity) : '—'}
          note={savingsCapacity ? 'Moyenne prévue sur 12 mois' : 'Demande un revenu récurrent'}
        />
      </Figures>
      {alerts.length > 0 && (
        <ul className="mt-3 divide-y rounded-lg border bg-card">
          {alerts.map(({ category, limit, remaining, status }) => (
            <li key={category} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5">
              <Link href={`/budget?ouvert=${category}`} className="font-medium underline-offset-4 hover:underline">
                {REPORTED_CATEGORIES[category]}
              </Link>
              <LimitBadge status={status} />
              <span className="ml-auto text-sm text-muted-foreground tabular-nums">
                {formatCad(-Number(remaining))} au-dessus de {formatCad(limit ?? 0)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Savings({ data: { savings, budget } }: { data: DashboardData }) {
  const goals = savings.goals.filter(({ closed }) => !closed);
  if (savings.goals.length === 0) return null;
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2>Épargne</h2>
        <Link href="/epargne" className="text-sm text-primary underline-offset-4 hover:underline">
          Voir les objectifs
        </Link>
      </div>
      <SavingsFigures savings={savings} capacity={budget.savingsCapacity} planned={budget.plannedSavings} />
      {goals.length > 0 && (
        <ul className="mt-3 divide-y overflow-hidden rounded-lg border bg-card">
          {goals.slice(0, SHOWN_GOALS).map((goal) => (
            <GoalRow key={goal.id} goal={goal} href={`/epargne?ouvert=${goal.id}`} />
          ))}
        </ul>
      )}
    </section>
  );
}

function SafetyFigures({ data: { safety, cards } }: { data: DashboardData }) {
  const { autonomy, emergencyMonths, emergencyTarget, missingCount } = safety;
  const { value, note } = autonomyText(autonomy);
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2>Sécurité financière</h2>
        <Link href="/securite" className="text-sm text-primary underline-offset-4 hover:underline">
          Voir le détail
        </Link>
      </div>
      <Figures className="sm:grid-cols-2 xl:grid-cols-4">
        <FigureText
          label="Autonomie sans salaire"
          value={value}
          note={
            <>
              {note}
              {missingCount > 0 && (
                <span className="mt-0.5 block text-attention">
                  {plural(missingCount, 'catégorie courante sans montant', 'catégories courantes sans montant')}
                </span>
              )}
            </>
          }
        />
        <FigureText
          label="Fonds d’urgence"
          value={emergencyMonths === null ? '—' : formatMonths(emergencyMonths)}
          note={`De dépenses essentielles, sur ${formatMonths(emergencyTarget)} visés`}
        />
        <FigureText
          label="Dettes de cartes"
          value={cards ? formatCad(cards.balance) : '—'}
          note={
            cards ? (
              `Minimums : ${formatCad(cards.minimumPayments)} par mois`
            ) : (
              <Link href="/cartes?ouvert=nouvelle" className="text-primary underline-offset-4 hover:underline">
                Ajouter une carte
              </Link>
            )
          }
        />
        <FigureText
          label="Crédit utilisé"
          value={cards ? formatPercent(cards.utilization) : '—'}
          note={cards ? <UtilizationBadge level={cards.level} /> : 'Aucune carte suivie'}
        />
      </Figures>
    </section>
  );
}

function SubscriptionFigures({ data: { subscriptions } }: { data: DashboardData }) {
  const { activeCount, upcomingCount, unusedCount } = subscriptions;
  return (
    <section>
      <h2 className="mb-3">Abonnements</h2>
      <Figures className="sm:grid-cols-3">
        <Figure
          label="Coût mensuel"
          totals={subscriptions.monthlyCost}
          note={`${plural(activeCount, 'abonnement actif', 'abonnements actifs')}${upcomingCount ? `, ${upcomingCount} à venir` : ''}`}
        />
        <Figure label="Coût annuel" totals={subscriptions.annualCost} note="Équivalent sur 12 mois" />
        <Figure
          label="Inutilisés ou oubliés"
          totals={subscriptions.unusedMonthlyCost}
          note={
            unusedCount
              ? `Par mois, pour ${plural(unusedCount, 'abonnement', 'abonnements')}`
              : 'Selon l’utilisation que vous indiquez'
          }
        />
      </Figures>
    </section>
  );
}

function ToConfirm({ items }: { items: DashboardData['toConfirm'] }) {
  if (items.length === 0) return null;
  return (
    <section className="rounded-lg bg-attention-soft px-5 py-4">
      <h2 className="text-attention">{plural(items.length, 'échéance à confirmer', 'échéances à confirmer')}</h2>
      <ul className="mt-2 divide-y divide-attention/15">
        {items.map((due) => (
          <li key={due.id} className="flex items-center gap-4 py-2">
            <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
              <div className="truncate font-medium">{due.name}</div>
              <div className="text-sm text-muted-foreground">
                {due.kind === 'income' ? 'Revenu prévu' : 'Prévu'} le {formatDate(due.date)}
              </div>
            </div>
            <span className="text-right tabular-nums">
              {formatMoney(due)}
              {due.isGross && ' brut'}
            </span>
            <SettleDue due={due} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function AddLinks() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline">
        <Link href="/revenus?ouvert=somme">Somme reçue</Link>
      </Button>
      <Button asChild>
        <Link href="/depenses?ouvert=nouvelle">Ajouter une dépense</Link>
      </Button>
    </div>
  );
}

function FirstSteps() {
  return (
    <section className="rounded-lg border bg-card px-5 py-10 text-center">
      <h2>Commencez par ce qui revient chaque mois</h2>
      <p className="mx-auto mt-2 mb-5 max-w-md text-muted-foreground">
        Votre salaire, vos dépenses fixes et vos abonnements suffisent pour obtenir vos premières prévisions.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/revenus?ouvert=nouveau">Ajouter un revenu</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/depenses?ouvert=recurrente">Ajouter une dépense récurrente</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/abonnements?ouvert=nouveau">Ajouter un abonnement</Link>
        </Button>
      </div>
    </section>
  );
}

export function Dashboard() {
  const { data, error, refetch } = useQuery(dashboardQuery);
  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : null;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Dashboard</h1>
          <p className="mt-1 text-muted-foreground first-letter:uppercase">{formatDate(data.today, { dateStyle: 'full' })}</p>
        </div>
        {!data.isEmpty && <AddLinks />}
      </div>

      <div className="mt-6 space-y-7">
        {data.isEmpty ? (
          <FirstSteps />
        ) : (
          <>
            <ToConfirm items={data.toConfirm} />
            <MonthFigures data={data} />
            <BudgetFigures data={data} />
            <SafetyFigures data={data} />
            <Savings data={data} />
            <PaymentRibbon today={data.today} payments={data.next30Days} />
            <SubscriptionFigures data={data} />
            <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
              <ForecastChart forecast={data.forecast} />
              {data.subscriptions.byCategory.length > 0 && (
                <CategoryBreakdown
                  title="Abonnements par catégorie"
                  description="Coût mensuel des abonnements actifs"
                  rows={data.subscriptions.byCategory.map(({ category, monthly }) => ({
                    label: CATEGORIES[category],
                    totals: monthly,
                  }))}
                />
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
