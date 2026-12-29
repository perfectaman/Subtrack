'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { CategoryBreakdown } from '@/components/category-breakdown';
import { Figure, Figures } from '@/components/figure';
import { LoadError } from '@/components/load-error';
import { SettleDue } from '@/components/settle-due';
import { Button } from '@/components/ui/button';
import { dashboardQuery, type DashboardData } from '@/lib/dashboard';
import { formatDate, formatMoney, formatMonth, visibleTotals, type Money } from '@/lib/format';
import { CATEGORIES } from '@/lib/subscriptions';
import { ForecastChart } from './forecast-chart';
import { PaymentRibbon } from './payment-ribbon';
import { PlannedSections } from './planned-sections';

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;
const list = (totals: Money[]) => visibleTotals(totals).map(formatMoney).join(' et ');

function MonthFigures({ data: { month, today } }: { data: DashboardData }) {
  return (
    <section>
      <h2 className="mb-3 first-letter:uppercase">{formatMonth(today.slice(0, 7))}</h2>
      <Figures className="sm:grid-cols-3">
        <Figure label="Revenus reçus" totals={month.received} note={`Encore prévu : ${list(month.incomeExpected)}`} />
        <Figure label="Dépenses" totals={month.spent} note={`Encore prévu : ${list(month.spendingExpected)}`} />
        <Figure
          label="Revenus moins dépenses"
          totals={month.balance}
          note={`Prévu à la fin du mois : ${list(month.projectedBalance)}`}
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
      <PlannedSections />
    </>
  );
}
