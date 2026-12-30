import { describe, expect, it } from 'vitest';
import { autonomyText, formatDays, type Autonomy } from './safety';

const result = (overrides: Partial<Autonomy>): Autonomy => ({
  scenario: 'ESSENTIAL', status: 'LIMITED', expenses: '1', need: '1', obligations: '0', days: 93, months: 3.1, depletedOn: '2027-04-02', ...overrides,
});

describe('autonomyText', () => {
  it('donne les jours, les mois et la date', () => {
    expect(autonomyText(result({}))).toEqual({ value: '93 jours', note: 'Environ 3,1 mois, jusqu’au 2 avril 2027' });
  });
  it('ne confond pas zéro, sans limite et inconnu', () => {
    expect(autonomyText(result({ days: 0, months: 0 })).value).toBe('0 jour');
    expect(autonomyText(result({ status: 'COVERED', days: null, months: null })).value).toBe('Sans limite');
    expect(autonomyText(result({ status: 'UNKNOWN', days: null, months: null })).value).toBe('—');
  });
  it('accorde le mot jour', () => {
    expect(formatDays(1)).toBe('1 jour');
  });
});
