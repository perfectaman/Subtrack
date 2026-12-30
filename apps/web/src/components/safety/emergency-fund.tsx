'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { Notice } from '@/components/notice';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/field';
import { api } from '@/lib/api';
import { formatCad, formatMonth } from '@/lib/format';
import { formatMonths, type EmergencyTier, type Safety } from '@/lib/safety';
import { useSave } from '@/lib/use-save';

const ADVICE = 'https://www.canada.ca/en/financial-consumer-agency/services/savings-investments/setting-up-emergency-funds.html';

function paceText({ remaining, recommendedMonthly, estimatedOn }: EmergencyTier, planned: string | null): string {
  if (Number(remaining) === 0) return 'Atteint';
  const left = `Il manque ${formatCad(remaining)}`;
  const monthly = planned ?? recommendedMonthly;
  if (monthly === null) return `${left}. Ajoutez votre revenu pour connaître un versement possible`;
  if (Number(monthly) === 0) return `${left}. Votre budget ne laisse rien à épargner pour l’instant`;
  const pace = `${formatCad(monthly)} par mois ${planned ? 'prévus' : 'conseillés'}`;
  return `${left}. ${pace}${estimatedOn ? `, atteint en ${formatMonth(estimatedOn.slice(0, 7))}` : ''}`;
}

export function EmergencyFund({ safety: { emergencyFund: fund, essentialMonthly } }: { safety: Safety }) {
  const aim = useSave(
    (months: number) => api<void>('/safety/emergency-fund', { method: 'PUT', body: { months } }),
    () => toast.success('Cible du fonds enregistrée'),
  );
  const hasEssentials = Number(essentialMonthly) > 0;
  const target = fund.tiers.find(({ months }) => months === fund.targetMonths);
  const drift = fund.goalCount === 1 && target && fund.goalTarget !== null ? Number(target.target) - Number(fund.goalTarget) : 0;

  return (
    <section>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-3">
        <h2>Fonds d’urgence</h2>
        <Link href="/epargne" className="text-sm text-primary underline-offset-4 hover:underline">
          {fund.goalCount > 0 ? 'Enregistrer un versement' : 'Voir l’épargne'}
        </Link>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        {formatCad(fund.saved)} de côté
        {fund.coveredMonths !== null && `, soit ${formatMonths(fund.coveredMonths)} de dépenses essentielles`}. L’
        <a href={ADVICE} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
          Agence de la consommation en matière financière du Canada
        </a>{' '}
        conseille de trois à six mois.
      </p>
      {!hasEssentials ? (
        <Notice>Enregistrez vos dépenses essentielles : elles fixent le montant à viser.</Notice>
      ) : (
        <>
          {fund.goalCount > 0 && Math.abs(drift) >= Number(essentialMonthly) * 0.05 && (
            <div className="mb-3">
              <Notice>
                Votre objectif d’épargne vise {formatCad(fund.goalTarget ?? 0)}, mais {formatMonths(fund.targetMonths)} de dépenses essentielles
                représentent {formatCad(target?.target ?? 0)}.{' '}
                <button type="button" className="font-medium underline underline-offset-4" onClick={() => aim.mutate(fund.targetMonths)}>
                  Ajuster l’objectif
                </button>
              </Notice>
            </div>
          )}
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {fund.tiers.map((tier) => {
              const isTarget = fund.goalCount > 0 && tier.months === fund.targetMonths;
              return (
                <li key={tier.months} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <div className="min-w-0 flex-1 basis-64">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <span className="flex items-center gap-2 font-medium">
                        {formatMonths(tier.months)}
                        {isTarget && <Badge>Visé</Badge>}
                        {tier.months > 6 && !isTarget && <Badge variant="muted">Facultatif</Badge>}
                      </span>
                      <span className="text-sm tabular-nums">
                        {formatCad(tier.target)}, {tier.percent} %
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Fonds d’urgence de ${formatMonths(tier.months)}`}
                      aria-valuenow={tier.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="mt-2 h-2 rounded-r bg-muted"
                    >
                      <div className="h-full rounded-r bg-primary" style={{ width: `${tier.percent}%` }} />
                    </div>
                    <p className="mt-1.5 text-[13px] text-muted-foreground">{paceText(tier, fund.plannedMonthly)}</p>
                  </div>
                  {!isTarget && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="max-sm:ml-auto"
                      aria-label={`Viser ${formatMonths(tier.months)}`}
                      disabled={aim.isPending}
                      onClick={() => aim.mutate(tier.months)}
                    >
                      Viser
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-3 empty:hidden">
            <FormError error={aim.error} />
          </div>
          <p className="mt-2 text-[13px] text-muted-foreground">
            « Viser » crée ou met à jour votre objectif d’épargne « Fonds d’urgence ». La même somme n’est comptée qu’une fois. Le versement
            conseillé comble le manque en un an, sans dépasser ce que votre budget laisse.
          </p>
        </>
      )}
    </section>
  );
}
