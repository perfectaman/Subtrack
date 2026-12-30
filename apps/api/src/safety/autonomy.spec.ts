import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { autonomy, daysGained, emergencyTier, missingCategories, type ExpenseLine, type Situation } from './autonomy.js';

const D = (value: number) => new Prisma.Decimal(value);
const line = (monthly: number, overrides: Partial<ExpenseLine> = {}): ExpenseLine => ({
  kind: 'expense', id: String(monthly), name: 'x', category: 'RENT', nature: 'FIXED', monthly: D(monthly), essential: true, ...overrides,
});
const groceries = line(500, { category: 'GROCERIES', nature: 'VARIABLE' });
const leisure = line(500, { category: 'LEISURE', nature: 'VARIABLE', essential: false });
const situation = (overrides: Partial<Situation> = {}): Situation => ({
  today: '2027-01-01', liquid: D(6000), lines: [line(1000), groceries, leisure], obligations: [], income: D(0), reduction: 20, ...overrides,
});

describe('autonomy', () => {
  it('compare les trois scénarios', () => {
    // 6000 / 1500 = 4 mois, soit 121,75 jours.
    expect(autonomy(situation(), 'ESSENTIAL')).toMatchObject({ status: 'LIMITED', days: 121, months: 4, depletedOn: '2027-05-02' });
    expect(autonomy(situation(), 'CURRENT')).toMatchObject({ days: 91, months: 3 });
    // L'épicerie baisse de 20 %, pas le loyer : 6000 / 1400.
    expect(autonomy(situation(), 'REDUCED')).toMatchObject({ days: 130, months: 4.2 });
  });

  it('retire les obligations des jours comme des mois', () => {
    const obligations = [
      { name: 'Facture', amount: D(1500), date: '2026-12-20', essential: true },
      { name: 'Voyage', amount: D(2500), date: '2027-03-01', essential: false },
    ];
    expect(autonomy(situation({ obligations }), 'ESSENTIAL')).toMatchObject({ months: 3, days: 91 });
    expect(autonomy(situation({ obligations }), 'CURRENT')).toMatchObject({ months: 1, days: 30 });
  });

  it('déduit les revenus maintenus', () => {
    expect(autonomy(situation({ income: D(500) }), 'ESSENTIAL').months).toBe(6);
    expect(autonomy(situation({ income: D(1500) }), 'ESSENTIAL')).toMatchObject({ status: 'COVERED', days: null });
  });

  it('donne zéro jour sans argent disponible, et rien sans donnée', () => {
    expect(autonomy(situation({ liquid: D(-50) }), 'ESSENTIAL')).toMatchObject({ days: 0, depletedOn: '2027-01-01' });
    expect(autonomy(situation({ liquid: D(-50), income: D(9000) }), 'ESSENTIAL')).toMatchObject({ status: 'LIMITED', days: 0 });
    expect(autonomy(situation({ liquid: null }), 'ESSENTIAL')).toMatchObject({ status: 'UNKNOWN', days: null });
    expect(autonomy(situation({ lines: [] }), 'ESSENTIAL').status).toBe('UNKNOWN');
  });

  it('ne donne pas de date absurde', () => {
    expect(autonomy(situation({ income: D(1499.99) }), 'ESSENTIAL').depletedOn).toBeNull();
  });

  it('mesure les jours gagnés sans une dépense', () => {
    const current = situation();
    expect(daysGained(current, leisure)).toBe(30);
    expect(daysGained(situation({ income: D(1500), lines: [line(1500), leisure] }), leisure)).toBeNull();
  });
});

describe('missingCategories', () => {
  it('signale les catégories courantes absentes', () => {
    expect(missingCategories(new Set(['RENT', 'FUEL', 'GROCERIES', 'PHONE']), ['INSURANCE'])).toEqual(['ELECTRICITY', 'INTERNET']);
  });
});

describe('emergencyTier', () => {
  const tier = (saved: number, capacity: number | null, planned: number | null = null) =>
    emergencyTier(3, D(1500), D(saved), { capacity: capacity === null ? null : D(capacity), planned: planned === null ? null : D(planned) }, '2027-01-15');
  it('recommande de combler le manque en un an, sans dépasser le budget', () => {
    expect(tier(900, 1000)).toMatchObject({ percent: 20, estimatedOn: '2028-01-31' });
    expect(tier(900, 1000).recommendedMonthly?.toNumber()).toBe(300);
    expect(tier(900, 100).recommendedMonthly?.toNumber()).toBe(100);
    expect(tier(900, 100).estimatedOn).toBe('2030-01-31');
  });
  it("n'invente ni versement ni date", () => {
    expect(tier(900, null)).toMatchObject({ recommendedMonthly: null, estimatedOn: null });
    expect(tier(900, -50).recommendedMonthly?.toNumber()).toBe(0);
    expect(tier(900, -50).estimatedOn).toBeNull();
    expect(tier(5000, 100)).toMatchObject({ percent: 100, estimatedOn: null });
  });
  it('suit le versement déjà prévu', () => {
    expect(tier(900, 1000, 1800).estimatedOn).toBe('2027-03-31');
  });
});
