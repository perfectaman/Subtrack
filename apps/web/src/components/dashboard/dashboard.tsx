'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LoadError } from '@/components/load-error';
import { Totals } from '@/components/money';
import { SettleDue } from '@/components/subscriptions/settle-due';
import { Button } from '@/components/ui/button';
import { formatDate, formatMoney, visibleTotals } from '@/lib/format';
import { dashboardQuery, type DashboardData } from '@/lib/subscriptions';
import { CategoryBreakdown } from './category-breakdown';
import { ForecastChart } from './forecast-chart';
import { PaymentRibbon } from './payment-ribbon';
import { PlannedSections } from './planned-sections';

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

function Figure({ label, children, note }: { label: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="bg-card px-5 py-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-[1.625rem] leading-tight font-semibold tracking-tight">{children}</dd>
      {note && <dd className="mt-1.5 text-[13px] text-muted-foreground">{note}</dd>}
    </div>
  );
}

function KeyFigures({ data }: { data: DashboardData }) {
  return (
    <dl className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2 xl:grid-cols-4">
      <Figure
        label="Coût mensuel"
        note={`${plural(data.activeCount, 'abonnement actif', 'abonnements actifs')}${data.upcomingCount ? `, ${data.upcomingCount} à venir` : ''}`}
      >
        <Totals totals={data.monthlyCost} />
      </Figure>
      <Figure label="Coût annuel" note="Équivalent sur 12 mois">
        <Totals totals={data.annualCost} />
      </Figure>
      <Figure
        label="Payé ce mois-ci"
        note={`Encore prévu : ${visibleTotals(data.expectedThisMonth).map(formatMoney).join(' et ')}`}
      >
        <Totals totals={data.paidThisMonth} />
      </Figure>
      <Figure
        label="Inutilisés ou oubliés"
        note={
          data.unusedCount
            ? `Par mois, pour ${plural(data.unusedCount, 'abonnement', 'abonnements')}`
            : 'Selon l’utilisation que vous indiquez'
        }
      >
        <Totals totals={data.unusedMonthlyCost} />
      </Figure>
    </dl>
  );
}

function ToConfirm({ data }: { data: DashboardData }) {
  if (data.toConfirm.length === 0) return null;
  return (
    <section className="rounded-lg bg-attention-soft px-5 py-4">
      <h2 className="text-attention">
        {plural(data.toConfirm.length, 'échéance à confirmer', 'échéances à confirmer')}
      </h2>
      <ul className="mt-2 divide-y divide-attention/15">
        {data.toConfirm.map((due) => (
          <li key={due.subscriptionId} className="flex items-center gap-4 py-2">
            <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
              <div className="truncate font-medium">{due.name}</div>
              <div className="text-sm text-muted-foreground">Prévu le {formatDate(due.date)}</div>
            </div>
            <span className="tabular-nums">{formatMoney(due)}</span>
            <SettleDue due={due} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Dashboard() {
  const { data, error, refetch } = useQuery(dashboardQuery);
  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : null;

  const addButton = (
    <Button asChild>
      <Link href="/abonnements?ouvert=nouveau">
        <Plus /> Ajouter un abonnement
      </Link>
    </Button>
  );
  const isEmpty = data.activeCount + data.upcomingCount === 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Dashboard</h1>
          <p className="mt-1 text-muted-foreground first-letter:uppercase">{formatDate(data.today, { dateStyle: 'full' })}</p>
        </div>
        {!isEmpty && addButton}
      </div>

      <div className="mt-6 space-y-5">
        {isEmpty ? (
          <section className="rounded-lg border bg-card px-5 py-12 text-center">
            <h2>Aucun abonnement en cours</h2>
            <p className="mx-auto mt-2 mb-5 max-w-md text-muted-foreground">
              Ajoutez vos abonnements pour voir leur coût réel, vos prochains prélèvements et vos prévisions.
            </p>
            {addButton}
          </section>
        ) : (
          <>
            <ToConfirm data={data} />
            <KeyFigures data={data} />
            <PaymentRibbon today={data.today} payments={data.next30Days} />
            <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
              <ForecastChart forecast={data.forecast} />
              {data.byCategory.length > 0 && <CategoryBreakdown categories={data.byCategory} />}
            </div>
          </>
        )}
      </div>
      <PlannedSections />
    </>
  );
}
