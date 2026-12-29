'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Figure, Figures } from '@/components/figure';
import { EmptyList, ItemList, ItemRow } from '@/components/item-list';
import { LoadError } from '@/components/load-error';
import { MonthPicker } from '@/components/month-picker';
import { RecurringRow } from '@/components/recurring-row';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { formatDate, formatMoney, formatMonth, localToday, visibleTotals } from '@/lib/format';
import { INCOME_TYPES, incomesQuery, type IncomeSource } from '@/lib/incomes';
import { usePanel } from '@/lib/use-panel';
import { IncomeReceiptForm, IncomeSourceForm } from './income-forms';

const NEW_SOURCE = 'nouveau';
const NEW_RECEIPT = 'somme';

function estimateNote({ estimate, variableAmount }: IncomeSource): string {
  if (estimate.kind === 'GROSS') return 'brut';
  if (estimate.basedOnReceipts > 1) return `moyenne de ${estimate.basedOnReceipts} versements`;
  if (estimate.basedOnReceipts === 1) return 'dernier versement';
  return variableAmount ? 'net, estimé' : 'net';
}

export function IncomesPage() {
  const { opened, open, close } = usePanel();
  const [month, setMonth] = useState(() => localToday().slice(0, 7));
  const { data, error, refetch } = useQuery({ ...incomesQuery(month), placeholderData: keepPreviousData });

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : null;

  const source = data.sources.find(({ id }) => id === opened);
  const receipt = data.receipts.find(({ id }) => id === opened);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Revenus</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => open(NEW_RECEIPT)}>
            Somme ponctuelle
          </Button>
          <Button onClick={() => open(NEW_SOURCE)}>
            <Plus /> Ajouter un revenu
          </Button>
        </div>
      </div>

      <div className="mt-6 space-y-8">
        <Figures className="sm:grid-cols-3">
          <Figure
            label={`Reçu en ${formatMonth(data.month)}`}
            totals={data.received}
            note={`Encore prévu : ${visibleTotals(data.expected).map(formatMoney).join(' et ')}`}
          />
          <Figure label="Estimation mensuelle nette" totals={data.monthlyNet} note="Revenus récurrents en cours" />
          <Figure label="Estimation annuelle nette" totals={data.annualNet} note="Équivalent sur 12 mois" />
        </Figures>
        {data.grossOnlyCount > 0 && (
          <p className="-mt-5 text-sm text-muted-foreground">
            {data.grossOnlyCount === 1 ? 'Un revenu déclaré en brut n’entre' : `${data.grossOnlyCount} revenus déclarés en brut n’entrent`}{' '}
            pas dans ces estimations. Le montant net sera connu dès la première somme confirmée.
          </p>
        )}

        <section>
          <h2 className="mb-3">Revenus récurrents</h2>
          {data.sources.length === 0 ? (
            <EmptyList>Ajoutez votre salaire ou vos allocations pour estimer vos revenus.</EmptyList>
          ) : (
            <ItemList>
              {data.sources.map((item) => (
                <RecurringRow
                  key={item.id}
                  item={item}
                  kind="income"
                  amount={item.estimate.amount}
                  isGross={item.estimate.kind === 'GROSS'}
                  amountNote={estimateNote(item)}
                  onOpen={() => open(item.id)}
                />
              ))}
            </ItemList>
          )}
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2>Sommes reçues</h2>
            <MonthPicker month={month} onChange={setMonth} />
          </div>
          {data.receipts.length === 0 ? (
            <EmptyList>Aucune somme reçue en {formatMonth(data.month)}.</EmptyList>
          ) : (
            <ItemList>
              {data.receipts.map((item) => (
                <ItemRow
                  key={item.id}
                  name={item.name}
                  details={`${formatDate(item.receivedOn)}, ${INCOME_TYPES[item.type].toLowerCase()}`}
                  amount={formatMoney(item)}
                  onOpen={() => open(item.id)}
                />
              ))}
            </ItemList>
          )}
        </section>
      </div>

      <Dialog open={opened !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {(opened === NEW_SOURCE || source) && (
          <DialogContent side="right" title={source?.name ?? 'Ajouter un revenu récurrent'}>
            <IncomeSourceForm source={source} onDone={close} />
          </DialogContent>
        )}
        {(opened === NEW_RECEIPT || receipt) && (
          <DialogContent side="right" title={receipt?.name ?? 'Ajouter une somme reçue'}>
            <IncomeReceiptForm receipt={receipt} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
