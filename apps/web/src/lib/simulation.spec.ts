import { describe, expect, it } from 'vitest';
import type { Projection } from './budget';
import { effectsOf } from './simulation';

const projection = (nets: string[], lowest: string | null): Projection => ({
  months: nets.map((net, index) => ({ month: `2027-0${index + 1}`, income: '0', spending: '0', net, endBalance: null })),
  savingsCapacity: '0',
  lowest: lowest === null ? null : { date: '2027-01-05', amount: lowest },
});

describe('effectsOf', () => {
  it('ne signale que les mois qui deviennent déficitaires', () => {
    const effects = effectsOf({ before: projection(['100', '-5', '20'], '50'), after: projection(['-10', '-90', '0.00'], '-10') });
    expect(effects.newDeficits).toEqual(['2027-01']);
    expect(effects.overdraft?.amount).toBe('-10');
    expect(effects.alreadyOverdrawn).toBeNull();
  });

  it('ne parle pas de découvert sans solde connu', () => {
    const same = projection(['100'], null);
    expect(effectsOf({ before: same, after: same })).toEqual({ overdraft: null, alreadyOverdrawn: null, newDeficits: [] });
  });
});
