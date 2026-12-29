'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CategoryBreakdown } from '@/components/category-breakdown';
import { Figure, Figures } from '@/components/figure';
import { EmptyList, ItemList, ItemRow } from '@/components/item-list';
import { LoadError } from '@/components/load-error';
import { MonthPicker } from '@/components/month-picker';
import { RecurringRow } from '@/components/recurring-row';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Select } from '@/components/ui/field';
import { EXPENSE_NATURES, expensesQuery, REPORTED_CATEGORIES, type Expense } from '@/lib/expenses';
import { formatDate, formatMoney, formatMonth, localToday, visibleTotals } from '@/lib/format';
import { usePanel } from '@/lib/use-panel';
import { ExpenseForm, RecurringExpenseForm } from './expense-forms';

const NEW_EXPENSE = 'nouvelle';
const NEW_RECURRING = 'recurrente';

const FILTERS: Record<string, { label: string; matches: (expense: Expense) => boolean }> = {
  all: { label: 'Toutes les dépenses', matches: () => true },
  fixed: { label: 'Fixes', matches: ({ nature }) => nature === 'FIXED' },
  variable: { label: 'Variables', matches: ({ nature }) => nature === 'VARIABLE' },
  recurring: { label: 'Récurrentes', matches: ({ recurring }) => recurring },
  oneOff: { label: 'Ponctuelles', matches: ({ recurring }) => !recurring },
};

const describe = ({ spentOn, category, nature, recurring }: Expense) =>
  [
    formatDate(spentOn),
    REPORTED_CATEGORIES[category],
    EXPENSE_NATURES[nature].toLowerCase(),
    recurring ? 'récurrente' : 'ponctuelle',
  ].join(', ');

export function ExpensesPage() {
  const router = useRouter();
  const { opened, open, close } = usePanel();
  const [month, setMonth] = useState(() => localToday().slice(0, 7));
  const [filter, setFilter] = useState('all');
  const { data, error, refetch } = useQuery({ ...expensesQuery(month), placeholderData: keepPreviousData });

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : null;

  const recurring = data.recurring.find(({ id }) => id === opened);
  const expense = data.expenses.find(({ id, subscriptionId }) => id === opened && !subscriptionId);
  const visible = data.expenses.filter((item) => FILTERS[filter]?.matches(item));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Dépenses</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => open(NEW_RECURRING)}>
            Dépense récurrente
          </Button>
          <Button onClick={() => open(NEW_EXPENSE)}>
            <Plus /> Ajouter une dépense
          </Button>
        </div>
      </div>

      <div className="mt-6 space-y-8">
        <Figures className="sm:grid-cols-3">
          <Figure
            label={`Dépensé en ${formatMonth(data.month)}`}
            totals={data.spent}
            note={`Encore prévu : ${visibleTotals(data.expected).map(formatMoney).join(' et ')}`}
          />
          <Figure label="Dépenses fixes" totals={data.spentFixed} note="Abonnements compris" />
          <Figure label="Dépenses variables" totals={data.spentVariable} />
        </Figures>

        <section>
          <h2 className="mb-1">Dépenses récurrentes</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Vos abonnements sont déjà comptés : ne les ajoutez pas ici une deuxième fois.
          </p>
          {data.recurring.length === 0 ? (
            <EmptyList>Ajoutez votre loyer, votre électricité ou vos remboursements de dettes.</EmptyList>
          ) : (
            <ItemList>
              {data.recurring.map((item) => (
                <RecurringRow
                  key={item.id}
                  item={item}
                  kind="expense"
                  amount={item.amount}
                  amountNote={REPORTED_CATEGORIES[item.category]}
                  onOpen={() => open(item.id)}
                />
              ))}
            </ItemList>
          )}
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2>Dépenses du mois</h2>
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-52">
                <Select aria-label="Filtrer les dépenses" value={filter} onChange={(event) => setFilter(event.target.value)}>
                  {Object.entries(FILTERS).map(([value, { label }]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
              <MonthPicker month={month} onChange={setMonth} />
            </div>
          </div>
          {visible.length === 0 ? (
            <EmptyList>
              {data.expenses.length ? 'Aucune dépense ne correspond à ce filtre.' : `Aucune dépense en ${formatMonth(data.month)}.`}
            </EmptyList>
          ) : (
            <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
              <ItemList>
                {visible.map((item) => (
                  <ItemRow
                    key={item.id}
                    name={item.name}
                    details={describe(item)}
                    amount={formatMoney(item)}
                    onOpen={() =>
                      item.subscriptionId ? router.push(`/abonnements?ouvert=${item.subscriptionId}`) : open(item.id)
                    }
                  />
                ))}
              </ItemList>
              <CategoryBreakdown
                title="Par catégorie"
                description={`Toutes les dépenses de ${formatMonth(data.month)}`}
                rows={data.byCategory.map(({ category, total }) => ({ label: REPORTED_CATEGORIES[category], totals: total }))}
              />
            </div>
          )}
        </section>
      </div>

      <Dialog open={opened !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {(opened === NEW_RECURRING || recurring) && (
          <DialogContent side="right" title={recurring?.name ?? 'Ajouter une dépense récurrente'}>
            <RecurringExpenseForm recurring={recurring} onDone={close} />
          </DialogContent>
        )}
        {(opened === NEW_EXPENSE || expense) && (
          <DialogContent side="right" title={expense?.name ?? 'Ajouter une dépense'}>
            <ExpenseForm expense={expense} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
