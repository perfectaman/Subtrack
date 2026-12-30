'use client';

import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Figures, FigureText } from '@/components/figure';
import { LoadError } from '@/components/load-error';
import { SettleDue } from '@/components/settle-due';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/field';
import { api } from '@/lib/api';
import { cardLabel, cardQuery, PAYMENT_MODES, type CardDetails as Details } from '@/lib/cards';
import { formatCad, formatDate, localToday } from '@/lib/format';
import { useSave } from '@/lib/use-save';
import { CardForm } from './card-form';
import { formatPercent, UtilizationBadge, UtilizationBar } from './utilization';

/** Montant et date envoyés d'un coup : solde relevé ou paiement. */
function AmountForm({
  path,
  method,
  names,
  labels,
  note,
  onDone,
}: {
  path: string;
  method: 'PUT' | 'POST';
  names: { amount: string; date: string };
  labels: { amount: string; date: string; submit: string; done: string };
  note: string;
  onDone: () => void;
}) {
  const save = useSave(
    (body: object) => api<void>(path, { method, body }),
    () => {
      toast.success(labels.done);
      onDone();
    },
  );
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  };
  return (
    <form onSubmit={onSubmit} className="mt-3 space-y-3 rounded-md bg-muted p-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label={labels.amount}>
          <Input name={names.amount} required placeholder="0,00" autoComplete="off" />
        </Field>
        <Field label={labels.date}>
          <Input name={names.date} type="date" required max={localToday()} defaultValue={localToday()} />
        </Field>
      </div>
      <p className="text-[13px] text-muted-foreground">{note}</p>
      <FormError error={save.error} />
      <Button type="submit" size="sm" disabled={save.isPending}>
        {labels.submit}
      </Button>
    </form>
  );
}

function Payments({ card }: { card: Details }) {
  const remove = useSave(
    (id: string) => api<void>(`/cards/${card.id}/payments/${id}`, { method: 'DELETE' }),
    () => toast.success('Paiement retiré'),
  );
  return (
    <section className="mt-7">
      <h2>Paiements enregistrés</h2>
      <div className="mt-3 empty:hidden">
        <FormError error={remove.error} />
      </div>
      {card.payments.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Aucun paiement enregistré.</p>
      ) : (
        <ul className="mt-3 divide-y border-y">
          {card.payments.map(({ id, amount, paidOn }) => (
            <li key={id} className="flex items-center gap-3 py-1 text-sm">
              <span className="flex-1">{formatDate(paidOn)}</span>
              <span className="font-medium tabular-nums">{formatCad(amount)}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Effacer le paiement du ${formatDate(paidOn)}`}
                title="Effacer ce paiement"
                disabled={remove.isPending}
                onClick={() => remove.mutate(id)}
              >
                <Trash2 className="text-muted-foreground" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Charges({ charges }: { charges: Details['charges'] }) {
  return (
    <section className="mt-7">
      <h2>Derniers achats portés à la carte</h2>
      {charges.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Choisissez cette carte en ajoutant une dépense ou un abonnement payé par carte de crédit.
        </p>
      ) : (
        <ul className="mt-3 divide-y border-y">
          {charges.map(({ id, name, amount, date }) => (
            <li key={id} className="flex items-baseline gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                {name}
                <span className="block text-[13px] text-muted-foreground">{formatDate(date)}</span>
              </span>
              <span className="font-medium tabular-nums">{formatCad(amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CardDetails({ id, onDone }: { id: string; onDone: () => void }) {
  const [panel, setPanel] = useState<'edit' | 'balance' | 'payment' | null>(null);
  const { data: card, error, refetch } = useQuery(cardQuery(id));
  const toggleClosed = useSave(
    (closed: boolean) => api<void>(`/cards/${id}/${closed ? 'close' : 'reopen'}`, { method: 'POST' }),
    () => toast.success(card?.closed ? 'Carte rouverte' : 'Carte fermée'),
  );
  if (!card) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : null;
  if (panel === 'edit') return <CardForm card={card} onDone={onDone} />;

  const toggle = (name: typeof panel) => setPanel(panel === name ? null : name);
  const interest = Number(card.monthlyInterest);
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 tabular-nums">
        <span>
          <span className="text-[1.625rem] leading-tight font-semibold tracking-tight">{formatCad(card.balance)}</span> dus
        </span>
        <span className="text-muted-foreground">
          {formatPercent(card.utilization)} de {formatCad(card.limit)}
        </span>
      </div>
      <UtilizationBar utilization={card.utilization} level={card.level} label="Part de la limite utilisée" />
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {!card.closed && <UtilizationBadge level={card.level} />} Solde relevé le {formatDate(card.asOf)}, puis achats et paiements
        enregistrés
      </p>

      {card.isDue && card.nextPayment && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-md bg-attention-soft px-4 py-3 text-sm">
          <span>Paiement du {formatDate(card.nextDueDate)} à confirmer</span>
          <SettleDue
            due={{ kind: 'card', id, name: cardLabel(card), currency: 'CAD', amount: card.nextPayment, date: card.nextDueDate, isGross: false }}
          />
        </div>
      )}

      <Figures className="mt-5 grid-cols-2">
        <FigureText
          label="Prochain paiement"
          value={card.nextPayment ? formatCad(card.nextPayment) : 'Rien à payer'}
          note={card.nextPayment ? `Le ${formatDate(card.nextDueDate)}` : undefined}
        />
        <FigureText
          label="Intérêts par mois"
          value={formatCad(interest)}
          note={`Estimation au taux de ${card.annualRate.replace('.', ',')} %, si le solde n’est pas payé en entier`}
        />
        <FigureText label="Paiement minimum" value={formatCad(card.minimumPayment)} />
        <FigureText
          label="Vous payez"
          value={card.fixedPayment ? formatCad(card.fixedPayment) : card.paymentMode === 'FULL' ? 'Tout' : 'Le minimum'}
          note={PAYMENT_MODES[card.paymentMode]}
        />
      </Figures>
      {card.statementDay && <p className="mt-3 text-sm text-muted-foreground">Relevé émis le {card.statementDay} de chaque mois.</p>}
      {card.notes && <p className="mt-3 text-sm whitespace-pre-wrap">{card.notes}</p>}

      <div className="mt-5 flex flex-wrap gap-2">
        {!card.closed && (
          <>
            <Button size="sm" onClick={() => toggle('payment')}>
              Enregistrer un paiement
            </Button>
            <Button variant="outline" size="sm" onClick={() => toggle('balance')}>
              Mettre à jour le solde
            </Button>
          </>
        )}
        <Button variant="outline" size="sm" onClick={() => setPanel('edit')}>
          Modifier
        </Button>
        <Button variant="ghost" size="sm" disabled={toggleClosed.isPending} onClick={() => toggleClosed.mutate(!card.closed)}>
          {card.closed ? 'Rouvrir la carte' : 'Fermer la carte'}
        </Button>
      </div>
      <div className="mt-3 empty:hidden">
        <FormError error={toggleClosed.error} />
      </div>
      {panel === 'payment' && (
        <AmountForm
          path={`/cards/${id}/payments`}
          method="POST"
          names={{ amount: 'amount', date: 'paidOn' }}
          labels={{ amount: 'Montant payé (CAD)', date: 'Date', submit: 'Enregistrer le paiement', done: 'Paiement enregistré' }}
          note="Le paiement réduit le solde de la carte et celui de votre compte. Ce n’est pas une dépense : les achats en sont déjà."
          onDone={() => setPanel(null)}
        />
      )}
      {panel === 'balance' && (
        <AmountForm
          path={`/cards/${id}/balance`}
          method="PUT"
          names={{ amount: 'balance', date: 'asOf' }}
          labels={{ amount: 'Solde dû (CAD)', date: 'À la date du', submit: 'Enregistrer le solde', done: 'Solde enregistré' }}
          note="Recopiez le solde affiché par votre banque, intérêts compris. Les achats et paiements suivants s’y ajouteront."
          onDone={() => setPanel(null)}
        />
      )}
      <Payments card={card} />
      <Charges charges={card.charges} />
    </>
  );
}
