'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Figures, FigureText } from '@/components/figure';
import { EmptyList, ItemList } from '@/components/item-list';
import { LoadError } from '@/components/load-error';
import { SettleDue } from '@/components/settle-due';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cardLabel, cardsQuery, type Card, type CardTotals } from '@/lib/cards';
import { formatCad, formatDate } from '@/lib/format';
import { usePanel } from '@/lib/use-panel';
import { CardDetails } from './card-details';
import { CardForm } from './card-form';
import { formatPercent, UtilizationBadge, UtilizationBar } from './utilization';

const NEW = 'nouvelle';
const ADVICE = 'https://www.canada.ca/en/financial-consumer-agency/services/credit-reports-score/improve-credit-score.html';

export function CardFigures({ totals }: { totals: CardTotals }) {
  return (
    <Figures className="sm:grid-cols-3">
      <FigureText label="Reste à rembourser" value={formatCad(totals.balance)} note={`Minimums : ${formatCad(totals.minimumPayments)} par mois`} />
      <FigureText
        label="Crédit utilisé"
        value={formatPercent(totals.utilization)}
        note={
          <>
            <UtilizationBadge level={totals.level} /> <span className="ml-1">sur {formatCad(totals.limit)}</span>
          </>
        }
      />
      <FigureText label="Crédit disponible" value={formatCad(totals.available)} note="Ce n’est pas une épargne" />
    </Figures>
  );
}

function CardRow({ card, onOpen }: { card: Card; onOpen: () => void }) {
  return (
    <li className="relative px-4 py-3 hover:bg-muted/60">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <button
            type="button"
            onClick={onOpen}
            className="text-left font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            {cardLabel(card)}
          </button>
          {!card.closed && <UtilizationBadge level={card.level} />}
        </span>
        <span className="text-sm tabular-nums">
          <span className="font-medium">{formatCad(card.balance)}</span> sur {formatCad(card.limit)}
        </span>
      </div>
      {!card.closed && (
        <>
          <UtilizationBar utilization={card.utilization} level={card.level} label={`Crédit utilisé sur ${cardLabel(card)}`} />
          <div className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-[13px] text-muted-foreground tabular-nums">
            <span>
              {card.nextPayment
                ? `${formatCad(card.nextPayment)} à payer le ${formatDate(card.nextDueDate)}`
                : `Rien à payer le ${formatDate(card.nextDueDate)}`}
            </span>
            <span>{formatPercent(card.utilization)} utilisés</span>
          </div>
          {card.isDue && card.nextPayment && (
            <div className="relative mt-2 flex justify-end">
              <SettleDue
                due={{
                  kind: 'card',
                  id: card.id,
                  name: cardLabel(card),
                  currency: 'CAD',
                  amount: card.nextPayment,
                  date: card.nextDueDate,
                  isGross: false,
                }}
              />
            </div>
          )}
        </>
      )}
    </li>
  );
}

export function CardsPage() {
  const { opened, open, close } = usePanel();
  const { data, error, refetch } = useQuery(cardsQuery);
  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : null;

  const active = data.cards.filter(({ closed }) => !closed);
  const closedCards = data.cards.filter(({ closed }) => closed);
  const current = data.cards.find(({ id }) => id === opened);
  const list = (cards: Card[]) => (
    <ItemList>
      {cards.map((card) => (
        <CardRow key={card.id} card={card} onOpen={() => open(card.id)} />
      ))}
    </ItemList>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Cartes de crédit</h1>
        <Button onClick={() => open(NEW)}>
          <Plus /> Ajouter une carte
        </Button>
      </div>

      <div className="mt-6 space-y-8">
        {active.length > 0 && <CardFigures totals={data.totals} />}
        <section>
          <h2 className="mb-3">Cartes ouvertes</h2>
          {active.length === 0 ? (
            <EmptyList>
              <span className="mx-auto block max-w-md">
                Ajoutez une carte pour suivre son solde, son échéance et la part de votre limite que vous utilisez.
              </span>
            </EmptyList>
          ) : (
            <>
              {list(active)}
              <p className="mt-3 text-[13px] text-muted-foreground">
                Le repère sur chaque barre marque 30 % de la limite, le maximum conseillé par l’
                <a href={ADVICE} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
                  Agence de la consommation en matière financière du Canada
                </a>
                . Les seuils « élevée » (60 %) et « proche de la limite » (90 %) sont des repères de SubTrack.
              </p>
            </>
          )}
        </section>
        {closedCards.length > 0 && (
          <section>
            <h2 className="mb-3">Cartes fermées</h2>
            {list(closedCards)}
          </section>
        )}
      </div>

      <Dialog open={opened !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {opened === NEW && (
          <DialogContent side="right" title="Ajouter une carte" description="Recopiez les montants de votre dernier relevé ou de l’application de votre banque.">
            <CardForm onDone={close} />
          </DialogContent>
        )}
        {current && (
          <DialogContent side="right" title={cardLabel(current)}>
            <CardDetails id={current.id} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
