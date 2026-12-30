import { Figures, FigureText } from '@/components/figure';
import { formatCad, formatShortDate } from '@/lib/format';
import { autonomyText, type Autonomy, type Safety } from '@/lib/safety';

export const scenarioLabel = (scenario: Autonomy['scenario'], reduction: number) =>
  ({
    ESSENTIAL: 'Dépenses essentielles',
    CURRENT: 'Mode de vie actuel',
    REDUCED: `Essentielles, variables réduites de ${reduction} %`,
  })[scenario];

export function AutonomyFigures({ scenarios, reduction }: { scenarios: Autonomy[]; reduction: number }) {
  return (
    <Figures className="sm:grid-cols-3">
      {scenarios.map((result) => {
        const { value, note } = autonomyText(result);
        return (
          <FigureText
            key={result.scenario}
            label={scenarioLabel(result.scenario, reduction)}
            value={value}
            note={
              <>
                {note}
                <span className="mt-0.5 block">{formatCad(result.need)} à sortir par mois</span>
              </>
            }
          />
        );
      })}
    </Figures>
  );
}

/** Le détail du calcul, pour pouvoir le refaire à la main. */
export function Calculation({ safety }: { safety: Safety }) {
  const { scenarios, obligations, liquidity, incomes, cardDebt } = safety;
  const essential = scenarios.find(({ scenario }) => scenario === 'ESSENTIAL');
  if (!essential) return null;
  const continuing = incomes.filter(({ continues }) => continues);
  return (
    <details className="mt-3 rounded-lg border bg-card px-5 py-3 text-sm">
      <summary className="cursor-pointer font-medium">Comment ce résultat est calculé</summary>
      <div className="mt-3 space-y-3 text-muted-foreground">
        <p>
          Argent disponible, moins les factures en attente, divisé par ce qui sort chaque mois une fois les revenus maintenus déduits. Un mois
          compte 30,4375 jours.
        </p>
        {essential.status === 'LIMITED' && (
          <p className="text-foreground tabular-nums">
            Dépenses essentielles : ({formatCad(liquidity.total ?? 0)} − {formatCad(essential.obligations)}) ÷ {formatCad(essential.need)}
          </p>
        )}
        {obligations.length > 0 && (
          <div>
            <p>Factures en attente et engagements décidés, à payer une seule fois :</p>
            <ul className="mt-1 divide-y text-foreground">
              {obligations.map(({ name, amount, date, essential: counted }) => (
                <li key={`${name}${date}`} className="flex items-baseline gap-3 py-1.5">
                  <span className="min-w-0 flex-1">
                    {name}, {formatShortDate(date)}
                    {!counted && <span className="text-muted-foreground"> (mode de vie actuel seulement)</span>}
                  </span>
                  <span className="tabular-nums">{formatCad(amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ul className="list-disc space-y-1 pl-5">
          <li>Votre salaire s’arrête aujourd’hui. {continuing.length > 0 ? `Continuent : ${continuing.map(({ name }) => name).join(', ')}.` : 'Aucun revenu ne continue.'}</li>
          <li>Une assurance-emploi ou une indemnité n’est comptée que si vous l’ajoutez dans vos revenus.</li>
          <li>Le crédit disponible n’est jamais compté comme de l’argent disponible.</li>
          {Number(cardDebt) > 0 && (
            <li>
              Vous devez {formatCad(cardDebt)} sur vos cartes. Seuls les paiements minimums sont comptés : la dette resterait en grande partie à
              rembourser, avec des intérêts.
            </li>
          )}
          <li>Les prix restent les mêmes et aucune dépense imprévue ne survient.</li>
        </ul>
      </div>
    </details>
  );
}
