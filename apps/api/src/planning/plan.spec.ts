import { describe, expect, it } from 'vitest';
import { monthOf } from '../common/dates.js';
import type { DueSchedule } from '../common/recurrence.js';
import { Prisma } from '../generated/prisma/client.js';
import { cardPayments, fromToday, monthOutlook, project, projectionToJson, type Actuals, type Plan, type PlannedItem } from './plan.js';

const D = (value: number) => new Prisma.Decimal(value);
const monthly = (next: string): DueSchedule => ({ interval: { unit: 'MONTH', count: 1 }, anchor: next, next });
const item = (overrides: Partial<PlannedItem>): PlannedItem => ({
  kind: 'expense',
  id: 'x',
  name: 'x',
  currency: 'CAD',
  amount: D(100),
  isGross: false,
  category: 'RENT',
  schedule: monthly('2027-01-31'),
  ...overrides,
});
const pay = (amount: number, next: string) =>
  item({ kind: 'income', category: null, amount: D(amount), schedule: monthly(next) });
const nothing: Actuals = { received: D(0), spent: D(0), spentByCategory: new Map() };
const plan = (items: PlannedItem[], limits: Plan['limits'] = new Map()): Plan => ({ items, limits, savings: [], cards: [] });
const january = monthOf('2027-01-01');

describe('monthOutlook', () => {
  it('réserve une limite au rythme des jours restants', () => {
    const limits = new Map([['GROCERIES', D(310)]] as const);
    const reserved = (today: string, spent = 0) =>
      monthOutlook(plan([], limits), january, today, new Map([['GROCERIES', D(spent)]])).reserved.toNumber();
    expect(reserved('2026-12-15')).toBe(310);
    expect(reserved('2027-01-01')).toBe(310);
    expect(reserved('2027-01-22')).toBe(100);
    expect(reserved('2027-01-31')).toBe(10);
    // Jamais plus que ce qui reste de la limite.
    expect(reserved('2027-01-22', 290)).toBe(20);
  });

  it('réserve ce qui reste de la limite, sans compter deux fois une échéance', () => {
    const groceries = item({ category: 'GROCERIES', amount: D(120), schedule: { interval: null, next: '2027-01-20' } });
    const limits = new Map([['GROCERIES', D(400)]] as const);
    const outlook = monthOutlook(plan([groceries], limits), january, '2027-01-10', new Map([['GROCERIES', D(150)]]));
    expect(outlook.scheduled.get('CAD').toNumber()).toBe(120);
    expect(outlook.reserved.toNumber()).toBe(130);
  });

  it('ne réserve rien si la limite est dépassée ou si le mois est terminé', () => {
    const limits = new Map([['GROCERIES', D(400)]] as const);
    expect(monthOutlook(plan([], limits), january, '2027-01-10', new Map([['GROCERIES', D(450)]])).reserved.toNumber()).toBe(0);
    expect(monthOutlook(plan([], limits), january, '2027-02-01').reserved.toNumber()).toBe(0);
    expect(monthOutlook(plan([], limits), january, '2027-01-01').reserved.toNumber()).toBe(400);
  });

  it('ignore un revenu brut', () => {
    expect(monthOutlook(plan([{ ...pay(3000, '2027-01-15'), isGross: true }]), january, '2027-01-01').income.get('CAD').toNumber()).toBe(0);
  });
});

describe('project', () => {
  it('enchaîne le solde de mois en mois et garde le 31', () => {
    const actuals = { received: D(500), spent: D(200), spentByCategory: new Map([['LEISURE', D(200)]] as const) };
    const result = projectionToJson(project(plan([item({}), pay(300, '2027-01-15')]), '2027-01-10', actuals, D(1000)));
    expect(result.months).toHaveLength(13);
    expect(result.months[0]).toEqual({ month: '2027-01', income: '800.00', spending: '300.00', net: '500.00', cardPayments: '0.00', savings: '0.00', endBalance: '1200.00' });
    expect(result.months[1]).toMatchObject({ month: '2027-02', net: '200.00', endBalance: '1400.00' });
    expect(result.months[12]?.endBalance).toBe('3600.00');
    expect(result.savingsCapacity).toBe('200.00');
  });

  it('trouve le creux entre un loyer et la paie suivante', () => {
    const items = [item({ amount: D(900), schedule: monthly('2027-02-01') }), pay(1000, '2027-02-15')];
    const result = project(plan(items), '2027-01-10', nothing, D(500));
    expect(result.lowest).toMatchObject({ date: '2027-02-01' });
    expect(result.lowest?.amount.toNumber()).toBe(-400);
    // La fin de mois, elle, reste positive : c'est ce que le calcul mensuel ne montre pas.
    expect(result.months[1]?.endBalance?.toNumber()).toBe(600);
  });

  it('passe les sorties avant les rentrées du même jour', () => {
    const items = [item({ amount: D(900), schedule: monthly('2027-02-01') }), pay(900, '2027-02-01')];
    expect(project(plan(items), '2027-01-10', nothing, D(100)).lowest?.amount.toNumber()).toBe(-800);
  });

  it("retire l'épargne prévue du solde, pas de la capacité d'épargne", () => {
    const saving = { remaining: D(250), monthly: D(100), savedThisMonth: D(40) };
    const result = project({ ...plan([pay(300, '2027-02-15')]), savings: [saving] }, '2027-01-10', nothing, D(50));
    expect(result.months.slice(0, 5).map(({ savings }) => savings.toNumber())).toEqual([60, 100, 90, 0, 0]);
    expect(result.months.slice(0, 3).map(({ endBalance }) => endBalance?.toNumber())).toEqual([-10, 190, 400]);
    expect(result.savingsCapacity.toNumber()).toBe(300);
    expect(result.lowest).toMatchObject({ date: '2027-01-31' });
  });

  it('rembourse une carte jusqu’à zéro sans y voir une dépense', () => {
    const card = { id: 'c', name: 'c', balance: D(250), payment: D(100), schedule: monthly('2026-12-31') };
    const result = project({ ...plan([pay(300, '2027-02-15')]), cards: [card] }, '2027-01-10', nothing, D(500));
    // L'échéance de décembre, en retard, part aujourd'hui ; celle du 31 janvier suit.
    expect(result.months.slice(0, 4).map(({ cardPayments: paid }) => paid.toNumber())).toEqual([200, 50, 0, 0]);
    expect(result.months.slice(0, 3).map(({ endBalance }) => endBalance?.toNumber())).toEqual([300, 550, 850]);
    expect(result.months[0]?.spending.toNumber()).toBe(0);
    expect(result.savingsCapacity.toFixed(2)).toBe('295.83');
    expect(result.lowest).toMatchObject({ date: '2027-01-31' });
  });

  it('règle le solde en entier à la prochaine échéance', () => {
    const card = { id: 'c', name: 'c', balance: D(250), payment: null, schedule: monthly('2027-01-31') };
    expect(cardPayments(card, '2027-01-10', '2027-12-31')).toEqual([{ date: '2027-01-31', amount: D(250) }]);
    expect(cardPayments({ ...card, balance: D(-20) }, '2027-01-10', '2027-12-31')).toEqual([]);
    expect(cardPayments({ ...card, payment: D(0) }, '2027-01-10', '2027-12-31')).toEqual([]);
  });

  it("n'invente pas de solde", () => {
    const result = project(plan([item({})]), '2027-01-10', nothing, null);
    expect(result.lowest).toBeNull();
    expect(result.months.every(({ endBalance }) => endBalance === null)).toBe(true);
  });

  it("n'ajoute pas les autres devises", () => {
    const [current] = project(plan([item({ currency: 'USD' })]), '2027-01-10', nothing, null).months;
    expect(current?.spending.toNumber()).toBe(0);
  });
});

describe('fromToday', () => {
  it('ramène une hypothèse passée à sa prochaine date utile', () => {
    expect(fromToday({ interval: null, next: '2026-12-01' }, '2027-01-10').next).toBe('2027-01-10');
    expect(fromToday(monthly('2026-10-31'), '2027-01-10').next).toBe('2027-01-31');
    expect(fromToday(monthly('2026-10-10'), '2027-01-10').next).toBe('2027-01-10');
    expect(fromToday(monthly('2027-03-01'), '2027-01-10').next).toBe('2027-03-01');
  });
});
