'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { ForecastNotices } from '@/components/budget/forecast-notices';
import { BalanceChart } from '@/components/charts/balance-chart';
import { EmptyList, ItemList } from '@/components/item-list';
import { LoadError } from '@/components/load-error';
import { Notice } from '@/components/notice';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { forecastQuery } from '@/lib/budget';
import { formatCad } from '@/lib/format';
import { GOAL_KINDS, savingsQuery, type Goal } from '@/lib/savings';
import { usePanel } from '@/lib/use-panel';
import { GoalDetails } from './goal-details';
import { GoalForm } from './goal-form';
import { GoalRow, SavingsFigures } from './goal-row';

const NEW = 'nouveau';

function Goals({ goals }: { goals: Goal[] }) {
  return (
    <ItemList>
      {goals.map((goal) => (
        <GoalRow key={goal.id} goal={goal} href={`/epargne?ouvert=${goal.id}`} />
      ))}
    </ItemList>
  );
}

export function SavingsPage() {
  const { opened, open, close } = usePanel();
  const savings = useQuery(savingsQuery);
  const forecast = useQuery(forecastQuery);
  const error = savings.error ?? forecast.error;
  if (!savings.data || !forecast.data) {
    return error ? <LoadError error={error} onRetry={() => void Promise.all([savings.refetch(), forecast.refetch()])} /> : null;
  }

  const { goals, projection } = savings.data;
  const { hasIncome, savingsCapacity, plannedSavings } = forecast.data;
  const capacity = hasIncome ? savingsCapacity : null;
  const excess = capacity === null ? 0 : Number(plannedSavings) - Math.max(0, Number(capacity));
  const active = goals.filter(({ closed }) => !closed);
  const closedGoals = goals.filter(({ closed }) => closed);
  const current = goals.find(({ id }) => id === opened);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Épargne</h1>
        <Button onClick={() => open(NEW)}>
          <Plus /> Ajouter un objectif
        </Button>
      </div>

      <div className="mt-6 space-y-8">
        {goals.length > 0 && (
          <>
            <ForecastNotices forecast={forecast.data} />
            {Number(plannedSavings) > 0 && excess > 0 && (
              <Notice>
                Vos versements prévus dépassent votre capacité d’épargne de {formatCad(excess)} par mois. Réduisez-les, ou reculez une date
                limite.
              </Notice>
            )}
            <SavingsFigures savings={savings.data} capacity={capacity} planned={plannedSavings} />
          </>
        )}
        <section>
          <h2 className="mb-3">Objectifs en cours</h2>
          {active.length === 0 ? (
            <EmptyList>
              <span className="mx-auto block max-w-md">
                Fonds d’urgence, voyage, voiture : indiquez un montant et une date pour savoir combien mettre de côté chaque mois.
              </span>
            </EmptyList>
          ) : (
            <Goals goals={active} />
          )}
        </section>
        {closedGoals.length > 0 && (
          <section>
            <h2 className="mb-3">Objectifs terminés</h2>
            <Goals goals={closedGoals} />
          </section>
        )}
        {Number(plannedSavings) > 0 && (
          <BalanceChart
            title="Épargne prévue"
            description="À la fin de chaque mois, si vos versements prévus ont lieu"
            label="Épargne prévue"
            months={projection.map(({ month, saved }) => ({ month, endBalance: saved }))}
          />
        )}
      </div>

      <Dialog open={opened !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {opened === NEW && (
          <DialogContent side="right" title="Ajouter un objectif">
            <GoalForm onDone={close} />
          </DialogContent>
        )}
        {current && (
          <DialogContent side="right" title={current.name} description={GOAL_KINDS[current.kind]}>
            <GoalDetails id={current.id} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
