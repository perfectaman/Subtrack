import { describe, expect, it } from 'vitest';
import { fromIsoDate } from '../common/dates.js';
import { Prisma } from '../generated/prisma/client.js';
import { goalOutlook, type GoalWithMovements } from './goal-outlook.js';

const D = (value: number) => new Prisma.Decimal(value);
const goal = (
  { deadline, monthly, moved = [], ...rest }: { deadline?: string; monthly?: number; moved?: [number, string][]; initial?: number } = {},
): GoalWithMovements => ({
  id: 'x', userId: 'x', name: 'x', kind: 'OTHER',
  liquid: true, notes: null, closedAt: null, createdAt: new Date(), updatedAt: new Date(),
  target: D(1200),
  initialAmount: D(rest.initial ?? 0),
  deadline: deadline ? fromIsoDate(deadline) : null,
  monthlyContribution: monthly ? D(monthly) : null,
  movements: moved.map(([amount, date]) => ({ amount: D(amount), movedOn: fromIsoDate(date) })),
});
const outlook = (value: GoalWithMovements, today = '2027-01-10') => {
  const { status, required, estimatedOn } = goalOutlook(value, today);
  return { status, estimatedOn, monthly: required?.monthly.toNumber(), weekly: required?.weekly.toNumber() };
};

describe('goalOutlook', () => {
  it('répartit le reste sur les fins de mois avant la date limite', () => {
    // Janvier à juin : la fin de juillet vient après la date limite.
    expect(outlook(goal({ deadline: '2027-07-15' }))).toEqual({ status: 'OPEN', estimatedOn: null, monthly: 200, weekly: 46.16 });
    expect(outlook(goal({ deadline: '2027-07-31' })).monthly).toBe(171.43);
    expect(outlook(goal({ deadline: '2027-01-20' }))).toMatchObject({ monthly: 1200, weekly: 1200 });
  });

  it('compare le rythme prévu à la date limite', () => {
    expect(outlook(goal({ deadline: '2027-07-15', monthly: 200 }))).toMatchObject({ status: 'ON_TRACK', estimatedOn: '2027-06-30' });
    expect(outlook(goal({ deadline: '2027-07-15', monthly: 199 }))).toMatchObject({ status: 'LATE', estimatedOn: '2027-07-31' });
    expect(outlook(goal({ deadline: '2027-01-20', monthly: 1200 })).status).toBe('ON_TRACK');
    expect(outlook(goal({ monthly: 200 }))).toMatchObject({ status: 'OPEN', estimatedOn: '2027-06-30' });
  });

  it('ne change pas de verdict une fois le versement du mois effectué', () => {
    const paid = goal({ deadline: '2027-07-15', monthly: 200, moved: [[200, '2027-01-05']] });
    expect(outlook(paid)).toMatchObject({ status: 'ON_TRACK', estimatedOn: '2027-06-30', monthly: 200 });
    // Un versement du mois dernier n'allège que le reste.
    expect(outlook(goal({ monthly: 200, moved: [[200, '2026-12-31']] })).estimatedOn).toBe('2027-05-31');
  });

  it('reconnaît un objectif atteint, puis entamé par un retrait', () => {
    expect(outlook(goal({ initial: 1200, deadline: '2026-01-01' })).status).toBe('REACHED');
    expect(outlook(goal({ initial: 1200, deadline: '2026-01-01', moved: [[-1, '2027-01-02']] })).status).toBe('OVERDUE');
  });

  it("n'annonce pas une date au-delà de cinquante ans", () => {
    expect(outlook(goal({ monthly: 1, deadline: '2027-12-31' }))).toMatchObject({ status: 'LATE', estimatedOn: null });
  });
});
