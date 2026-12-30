import { describe, expect, it } from 'vitest';
import { Prisma, type CreditCard } from '../generated/prisma/client.js';
import { plannedPayment, utilization, utilizationLevel } from './card-status.js';

const D = (value: number) => new Prisma.Decimal(value);

describe('utilisation du crédit', () => {
  it.each([
    [0, 'LOW'], [299.99, 'LOW'], [300, 'MODERATE'], [600, 'HIGH'], [900, 'NEAR_LIMIT'], [1200, 'NEAR_LIMIT'], [-50, 'LOW'],
  ])('%s $ sur 1 000 $ : %s', (balance, level) => {
    expect(utilizationLevel(utilization(D(balance), D(1000)))).toBe(level);
  });
});

describe('plannedPayment', () => {
  const card = (paymentMode: CreditCard['paymentMode'], fixed: number | null) =>
    plannedPayment({ paymentMode, minimumPayment: D(25), fixedPayment: fixed === null ? null : D(fixed) } as CreditCard)?.toNumber();
  it('ne descend jamais sous le minimum', () => {
    expect(card('MINIMUM', null)).toBe(25);
    expect(card('FIXED', 100)).toBe(100);
    expect(card('FIXED', 10)).toBe(25);
    expect(card('FULL', null)).toBeUndefined();
  });
});
