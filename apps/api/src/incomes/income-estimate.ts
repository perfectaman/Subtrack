import { Prisma, type IncomeSource } from '../generated/prisma/client.js';
import type { AmountKind } from '../generated/prisma/enums.js';

/** Nombre de sommes récentes utilisées pour estimer un revenu. */
export const ESTIMATE_SAMPLE = 6;

export interface IncomeEstimate {
  amount: Prisma.Decimal;
  kind: AmountKind;
  basedOnReceipts: number;
}

/**
 * Un salaire variable ou déclaré en brut est estimé d'après les dernières sommes
 * réellement reçues. SubTrack ne calcule pas l'impôt : sans somme reçue, un montant
 * brut reste brut et n'entre dans aucun total net.
 */
export function estimateIncome(
  source: Pick<IncomeSource, 'amount' | 'amountKind' | 'variableAmount' | 'currency'>,
  latestReceipts: { amount: Prisma.Decimal; currency: string }[],
): IncomeEstimate {
  const sample = latestReceipts
    .filter(({ currency }) => currency === source.currency)
    .slice(0, ESTIMATE_SAMPLE);
  const declaredIsReliable = source.amountKind === 'NET' && !source.variableAmount;
  if (declaredIsReliable || sample.length === 0) {
    return { amount: source.amount, kind: source.amountKind, basedOnReceipts: 0 };
  }
  return { amount: Prisma.Decimal.sum(...sample.map(({ amount }) => amount)).div(sample.length), kind: 'NET', basedOnReceipts: sample.length };
}
