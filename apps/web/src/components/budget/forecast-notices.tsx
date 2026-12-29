import Link from 'next/link';
import { Notice } from '@/components/notice';
import type { Forecast } from '@/lib/budget';

/** Dit ce qui manque aux données avant de laisser lire une prévision. */
export function ForecastNotices({ forecast }: { forecast: Pick<Forecast, 'hasIncome' | 'unconfirmedCount' | 'hasOtherCurrencies'> }) {
  const { hasIncome, unconfirmedCount, hasOtherCurrencies } = forecast;
  if (hasIncome && !unconfirmedCount && !hasOtherCurrencies) return null;
  return (
    <Notice>
      <ul className="space-y-1">
        {!hasIncome && (
          <li>
            Aucun revenu net récurrent n’est connu : les prévisions ne montrent que vos dépenses.{' '}
            <Link href="/revenus?ouvert=nouveau" className="font-medium underline underline-offset-4">
              Ajouter un revenu
            </Link>
          </li>
        )}
        {unconfirmedCount > 0 && (
          <li>
            {unconfirmedCount === 1 ? 'Une échéance arrivée n’est pas confirmée' : `${unconfirmedCount} échéances arrivées ne sont pas confirmées`}{' '}
            : le solde estimé peut être faux.{' '}
            <Link href="/" className="font-medium underline underline-offset-4">
              Confirmer sur le dashboard
            </Link>
          </li>
        )}
        {hasOtherCurrencies && <li>Les montants qui ne sont pas en dollars canadiens sont exclus de cette page.</li>}
      </ul>
    </Notice>
  );
}
