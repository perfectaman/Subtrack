import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { estimateIncome } from './income-estimate.js';

const source = (amountKind: 'NET' | 'GROSS', variableAmount: boolean) => ({
  amount: new Prisma.Decimal(1000),
  amountKind,
  variableAmount,
  currency: 'CAD',
});
const received = (...amounts: number[]) =>
  amounts.map((amount) => ({ amount: new Prisma.Decimal(amount), currency: 'CAD' }));

describe('estimateIncome', () => {
  it.each([
    ['net fixe : montant déclaré', source('NET', false), received(900), '1000.00', 'NET', 0],
    ['net variable : moyenne reçue', source('NET', true), received(900, 1000, 1101), '1000.33', 'NET', 3],
    ['net variable sans historique', source('NET', true), [], '1000.00', 'NET', 0],
    ['brut sans historique : reste brut', source('GROSS', false), [], '1000.00', 'GROSS', 0],
    ['brut : devient net dès la première paie', source('GROSS', false), received(780), '780.00', 'NET', 1],
    ['six dernières sommes seulement', source('NET', true), received(1, 1, 1, 1, 1, 1, 500), '1.00', 'NET', 6],
  ])('%s', (_, input, receipts, amount, kind, basedOnReceipts) => {
    const estimate = estimateIncome(input, receipts);
    expect({ ...estimate, amount: estimate.amount.toFixed(2) }).toEqual({ amount, kind, basedOnReceipts });
  });

  it("ignore les sommes reçues dans une autre devise", () => {
    const estimate = estimateIncome(source('NET', true), [{ amount: new Prisma.Decimal(5), currency: 'USD' }]);
    expect(estimate.basedOnReceipts).toBe(0);
  });
});
