'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { BalanceChart } from '@/components/charts/balance-chart';
import { CashflowChart } from '@/components/charts/cashflow-chart';
import { Figures, FigureText } from '@/components/figure';
import { EmptyList, ItemList } from '@/components/item-list';
import { LoadError } from '@/components/load-error';
import { MonthPicker } from '@/components/month-picker';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { budgetQuery, forecastQuery, type BudgetOverview, type Forecast, type ReportedCategory } from '@/lib/budget';
import { REPORTED_CATEGORIES } from '@/lib/expenses';
import { formatCad, formatDate, formatMonth, localToday } from '@/lib/format';
import { usePanel } from '@/lib/use-panel';
import { BalanceForm, LimitForm } from './budget-forms';
import { ForecastNotices } from './forecast-notices';
import { LimitRow } from './limit-row';

const NEW_LIMIT = 'limite';
const BALANCE = 'solde';

const isCategory = (value: string | null): value is ReportedCategory => value !== null && value in REPORTED_CATEGORIES;

function lowestNote({ lowest, balance }: Forecast) {
  if (!lowest || !balance) return 'Demande un solde de départ';
  if (lowest.amount === balance.estimated) return 'Le solde ne descend pas plus bas sur 12 mois';
  return `Au plus bas : ${formatCad(lowest.amount)} le ${formatDate(lowest.date)}`;
}

function ForecastFigures({ forecast, onBalance }: { forecast: Forecast; onBalance: () => void }) {
  const { balance, months, savingsCapacity, hasIncome } = forecast;
  const endOfMonth = months[0]?.endBalance;
  return (
    <Figures className="sm:grid-cols-3">
      <FigureText
        label="Solde estimé aujourd’hui"
        value={balance ? formatCad(balance.estimated) : 'Non renseigné'}
        note={
          <button type="button" onClick={onBalance} className="text-primary underline-offset-4 hover:underline">
            {balance ? `Relevé le ${formatDate(balance.asOf)}, mettre à jour` : 'Indiquer le solde du compte'}
          </button>
        }
      />
      <FigureText label="Prévu à la fin du mois" value={endOfMonth ? formatCad(endOfMonth) : '—'} note={lowestNote(forecast)} />
      <FigureText
        label="Capacité d’épargne par mois"
        value={hasIncome ? formatCad(savingsCapacity) : '—'}
        note={hasIncome ? 'Moyenne prévue sur les 12 prochains mois' : 'Demande un revenu récurrent'}
      />
    </Figures>
  );
}

function Limits({
  data,
  onMonthChange,
  onOpen,
  onAdd,
}: {
  data: BudgetOverview;
  onMonthChange: (month: string) => void;
  onOpen: (category: string) => void;
  onAdd: () => void;
}) {
  const limited = data.categories.filter(({ limit }) => limit !== null);
  const free = data.categories.filter(({ limit }) => limit === null);
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2>Limites par catégorie</h2>
        <MonthPicker month={data.month} onChange={onMonthChange} />
      </div>
      {limited.length === 0 ? (
        <EmptyList>
          <span className="mx-auto block max-w-md">
            Fixez une limite pour l’alimentation, l’essence ou les loisirs. Ces dépenses entreront alors dans vos prévisions.
          </span>
          <Button className="mt-4" onClick={onAdd}>
            Fixer une première limite
          </Button>
        </EmptyList>
      ) : (
        <ItemList>
          {limited.map((row) => (
            <LimitRow key={row.category} row={row} onOpen={() => onOpen(row.category)} />
          ))}
        </ItemList>
      )}
      {free.length > 0 && (
        <>
          <h3 className="mt-6 mb-3 text-sm font-semibold">Sans limite en {formatMonth(data.month)}</h3>
          <ItemList>
            {free.map((row) => (
              <LimitRow key={row.category} row={row} onOpen={() => onOpen(row.category)} />
            ))}
          </ItemList>
        </>
      )}
      {data.hasOtherCurrencies && (
        <p className="mt-2 text-sm text-muted-foreground">Les dépenses dans une autre devise ne sont pas comparées aux limites.</p>
      )}
    </section>
  );
}

export function BudgetPage() {
  const { opened, open, close } = usePanel();
  const [month, setMonth] = useState(() => localToday().slice(0, 7));
  const budget = useQuery({ ...budgetQuery(month), placeholderData: keepPreviousData });
  const forecast = useQuery(forecastQuery);

  const error = budget.error ?? forecast.error;
  if (!budget.data || !forecast.data) {
    return error ? <LoadError error={error} onRetry={() => void Promise.all([budget.refetch(), forecast.refetch()])} /> : null;
  }
  const { months, balance } = forecast.data;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Budget</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => open(BALANCE)}>
            Solde du compte
          </Button>
          <Button onClick={() => open(NEW_LIMIT)}>Fixer une limite</Button>
        </div>
      </div>

      <div className="mt-6 space-y-8">
        <ForecastNotices forecast={forecast.data} />
        <ForecastFigures forecast={forecast.data} onBalance={() => open(BALANCE)} />
        <Limits data={budget.data} onMonthChange={setMonth} onOpen={open} onAdd={() => open(NEW_LIMIT)} />
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <CashflowChart
            title="Revenus et dépenses prévus"
            description="Mois en cours, puis 12 mois. Vos limites y comptent comme des dépenses."
            months={months}
          />
          {balance && (
            <BalanceChart title="Solde prévu" description="À la fin de chaque mois, d’après votre solde estimé, épargne et paiements de cartes déduits" months={months} />
          )}
        </div>
      </div>

      <Dialog open={opened !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {opened === BALANCE && (
          <DialogContent title="Solde du compte" description="Recopiez le solde affiché par votre banque.">
            <BalanceForm balance={balance} onDone={close} />
          </DialogContent>
        )}
        {(opened === NEW_LIMIT || isCategory(opened)) && (
          <DialogContent title={isCategory(opened) ? REPORTED_CATEGORIES[opened] : 'Fixer une limite'}>
            <LimitForm initial={isCategory(opened) ? opened : undefined} categories={budget.data.categories} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
