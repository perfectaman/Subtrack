import { describe, expect, it } from 'vitest';
import { addDays, formatDate, formatMoney, localToday, relativeDay, shiftMonth, visibleTotals } from './format';

const spaces = (text: string) => text.replace(/\s/g, ' ');

describe('format', () => {
  it('distingue les dollars canadiens et américains', () => {
    expect(spaces(formatMoney({ amount: '1234.5', currency: 'CAD' }))).toBe('1 234,50 $');
    expect(spaces(formatMoney({ amount: '20.00', currency: 'USD' }))).toBe('20,00 $ US');
  });

  it('masque les devises à zéro sans jamais laisser un total vide', () => {
    const [cad, usd] = [{ currency: 'CAD', amount: '0.00' }, { currency: 'USD', amount: '14.99' }];
    expect(visibleTotals([cad, usd])).toEqual([usd]);
    expect(visibleTotals([cad])).toEqual([cad]);
  });

  it("n'avance ni ne recule une date selon le fuseau", () => {
    expect(formatDate('2027-01-01')).toBe('1 janvier 2027');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(localToday(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });

  it('change de mois en passant les années', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });

  it("exprime l'écart en jours", () => {
    expect(relativeDay('2027-01-02', '2027-01-01')).toBe('demain');
    expect(relativeDay('2026-12-29', '2027-01-01')).toBe('il y a 3 jours');
  });
});
