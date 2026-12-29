import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { annualAmount, monthlyAmount, nextOccurrence, occurrences, type RecurrenceInterval } from './recurrence.js';

const every = (count: number, unit: RecurrenceInterval['unit']): RecurrenceInterval => ({ count, unit });

describe('coûts équivalents', () => {
  it.each([
    [every(1, 'MONTH'), '10.00', '120.00'],
    [every(1, 'YEAR'), '0.83', '10.00'],
    [every(3, 'MONTH'), '3.33', '40.00'],
    [every(1, 'WEEK'), '43.33', '520.00'],
    [every(2, 'WEEK'), '21.67', '260.00'],
    [every(30, 'DAY'), '10.14', '121.67'],
  ])('10 $ sur %o', (interval, monthly, annual) => {
    const price = new Prisma.Decimal('10');
    expect(monthlyAmount(price, interval).toFixed(2)).toBe(monthly);
    expect(annualAmount(price, interval).toFixed(2)).toBe(annual);
  });
});

describe('échéances', () => {
  it('conserve le 31 après un mois court', () => {
    const schedule = { interval: every(1, 'MONTH'), anchor: '2027-01-31' };
    expect(occurrences(schedule, '2027-01-31', '2027-05-31')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
      '2027-05-31',
    ]);
  });

  it('gère un abonnement annuel pris un 29 février', () => {
    const schedule = { interval: every(1, 'YEAR'), anchor: '2028-02-29' };
    expect(nextOccurrence(schedule, '2028-02-29')).toBe('2029-02-28');
    expect(nextOccurrence(schedule, '2031-03-01')).toBe('2032-02-29');
  });

  it("franchit le changement d'heure et la fin d'année", () => {
    const schedule = { interval: every(2, 'WEEK'), anchor: '2026-10-23' };
    expect(occurrences(schedule, '2026-10-23', '2027-01-15')).toEqual([
      '2026-10-23',
      '2026-11-06',
      '2026-11-20',
      '2026-12-04',
      '2026-12-18',
      '2027-01-01',
      '2027-01-15',
    ]);
  });

  it('avance toujours strictement, quel que soit l’intervalle', () => {
    for (const unit of ['DAY', 'WEEK', 'MONTH', 'YEAR'] as const) {
      for (const count of [1, 2, 5, 13]) {
        const dates = occurrences({ interval: every(count, unit), anchor: '2027-01-31' }, '2027-01-31', '2030-12-31');
        expect(dates).toEqual([...new Set(dates)].sort());
      }
    }
  });

  it("renvoie l'ancre si elle est encore à venir", () => {
    expect(nextOccurrence({ interval: every(1, 'MONTH'), anchor: '2027-06-10' }, '2027-01-01')).toBe('2027-06-10');
  });
});
