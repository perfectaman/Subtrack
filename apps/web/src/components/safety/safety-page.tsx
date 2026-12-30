'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { LoadError } from '@/components/load-error';
import { Notice } from '@/components/notice';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import type { ReportedCategory } from '@/lib/budget';
import { REPORTED_CATEGORIES } from '@/lib/expenses';
import { safetyQuery, type Safety } from '@/lib/safety';
import { usePanel } from '@/lib/use-panel';
import { useSave } from '@/lib/use-save';
import { AutonomyFigures, Calculation } from './autonomy';
import { EmergencyFund } from './emergency-fund';
import { Essentials } from './essentials';
import { AssetForm, Liquidity } from './liquidity';
import { Simulator } from './simulator';

const NEW_ASSET = 'compte';
/** Un montant qui varie se saisit comme une limite de budget, les autres comme une dépense récurrente. */
const VARIABLE = new Set<ReportedCategory>(['GROCERIES', 'TRANSPORT']);
const addHref = (category: ReportedCategory) => (VARIABLE.has(category) ? `/budget?ouvert=${category}` : '/depenses?ouvert=recurrente');

/** Dit ce qui manque avant de laisser lire l'autonomie. */
function Missing({ safety: { missing, liquidity, notApplicable, variableReduction, hasOtherCurrencies } }: { safety: Safety }) {
  const dismiss = useSave((category: ReportedCategory) =>
    api<void>('/safety/settings', { method: 'PUT', body: { variableReduction, notApplicable: [...notApplicable, category] } }),
  );
  if (missing.length === 0 && liquidity.account !== null && !hasOtherCurrencies) return null;
  const link = 'inline-block py-1 font-medium underline underline-offset-4';
  return (
    <Notice>
      <div className="space-y-2">
        {liquidity.account === null && (
          <p>
            Le solde de votre compte n’est pas renseigné.{' '}
            <Link href="/budget?ouvert=solde" className={link}>
              Indiquer le solde
            </Link>
          </p>
        )}
        {missing.length > 0 && (
          <>
            <p>Sans ces montants, l’autonomie affichée est sans doute trop longue :</p>
            <ul>
              {missing.map((category) => (
                <li key={category} className="flex flex-wrap items-center gap-x-4">
                  <span className="min-w-28 font-medium">{REPORTED_CATEGORIES[category]}</span>
                  <Link href={addHref(category)} className={link} aria-label={`Ajouter : ${REPORTED_CATEGORIES[category]}`}>
                    Ajouter
                  </Link>
                  <button
                    type="button"
                    className={link}
                    aria-label={`Je ne paie pas : ${REPORTED_CATEGORIES[category]}`}
                    disabled={dismiss.isPending}
                    onClick={() => dismiss.mutate(category)}
                  >
                    Je ne paie pas ça
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {hasOtherCurrencies && <p>Les dépenses qui ne sont pas en dollars canadiens sont exclues de cette page.</p>}
      </div>
    </Notice>
  );
}

function NotApplicable({ safety: { notApplicable, variableReduction } }: { safety: Safety }) {
  const restore = useSave(() => api<void>('/safety/settings', { method: 'PUT', body: { variableReduction, notApplicable: [] } }));
  if (notApplicable.length === 0) return null;
  return (
    <p className="text-[13px] text-muted-foreground">
      Vous avez indiqué ne pas payer : {notApplicable.map((category) => REPORTED_CATEGORIES[category].toLowerCase()).join(', ')}.{' '}
      <button type="button" className="text-primary underline underline-offset-4" disabled={restore.isPending} onClick={() => restore.mutate()}>
        Revoir ces choix
      </button>
    </p>
  );
}

export function SafetyPage() {
  const { opened, open, close } = usePanel();
  const { data, error, refetch } = useQuery(safetyQuery);
  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : null;
  const asset = data.liquidity.assets.find(({ id }) => id === opened);

  return (
    <>
      <h1>Sécurité financière</h1>
      <p className="mt-1 text-muted-foreground">Estimations d’après ce que vous avez enregistré, en dollars canadiens.</p>
      <div className="mt-6 space-y-8">
        <Missing safety={data} />
        <section>
          <h2 className="mb-3">Combien de temps puis-je tenir sans salaire ?</h2>
          <AutonomyFigures scenarios={data.scenarios} reduction={data.variableReduction} />
          <Calculation safety={data} />
        </section>
        <Simulator key={data.variableReduction} safety={data} />
        <EmergencyFund safety={data} />
        <Essentials safety={data} />
        <Liquidity safety={data} onAdd={() => open(NEW_ASSET)} onOpen={open} />
        <NotApplicable safety={data} />
      </div>
      <Dialog open={opened !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {(opened === NEW_ASSET || asset) && (
          <DialogContent title={asset?.name ?? 'Ajouter un compte ou des espèces'}>
            <AssetForm asset={asset} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
