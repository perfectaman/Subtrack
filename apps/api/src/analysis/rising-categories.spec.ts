import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { risingCategories } from './analysis.service.js';

const D = (value: number) => new Prisma.Decimal(value);
const month = (groceries: number, fuel: number) => new Map([['GROCERIES', D(groceries)], ['FUEL', D(fuel)]] as const);

describe('risingCategories', () => {
  const history = new Map([
    ['2026-09', month(300, 90)],
    ['2026-10', month(330, 90)],
    ['2026-11', month(360, 90)],
    ['2026-12', month(450, 60)],
  ]);

  it('ne garde que les hausses du dernier mois complet', () => {
    expect(risingCategories(history, '2027-01-15')).toEqual([{ category: 'GROCERIES', lastMonth: '450.00', average: '330.00' }]);
  });

  it("ne conclut rien d'un historique incomplet", () => {
    expect(risingCategories(new Map([...history].slice(1)), '2027-01-15')).toBeNull();
    expect(risingCategories(history, '2027-02-15')).toBeNull();
  });
});
