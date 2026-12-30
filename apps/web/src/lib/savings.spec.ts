import { describe, expect, it } from 'vitest';
import { outlookText, type Goal } from './savings';

const goal = (overrides: Partial<Goal>): Goal => ({
  id: 'x', name: 'x', kind: 'OTHER', target: '1200.00', initialAmount: '0.00', saved: '0.00', remaining: '1200.00', percent: 0,
  deadline: null, monthlyContribution: null, status: 'OPEN', requiredMonthly: null, requiredWeekly: null, estimatedOn: null,
  closed: false, notes: null, ...overrides,
});
const text = (overrides: Partial<Goal>) => outlookText(goal(overrides)).replace(/\s/g, ' ');
const planned = { deadline: '2027-07-15', requiredMonthly: '200.00', requiredWeekly: '46.16' };

describe('outlookText', () => {
  it('dit ce qui manque ou ce qui est prévu', () => {
    expect(text({})).toBe('Sans date limite ni versement prévu');
    expect(text(planned)).toBe('Il faut 200,00 $ par mois d’ici le 15 juillet 2027');
    expect(text({ ...planned, status: 'LATE', monthlyContribution: '50.00' })).toMatch(/^Il faudrait 200,00 \$/);
    expect(text({ ...planned, status: 'ON_TRACK', monthlyContribution: '250.00', estimatedOn: '2027-05-31' })).toBe(
      'Atteint en mai 2027 à 250,00 $ par mois',
    );
    expect(text({ monthlyContribution: '1.00' })).toBe('Plus de 50 ans à 1,00 $ par mois');
    expect(text({ status: 'REACHED' })).toBe('Objectif atteint');
    expect(text({ status: 'OVERDUE', deadline: '2027-01-05' })).toMatch(/^Il manque 1 200,00 \$/);
  });
});
