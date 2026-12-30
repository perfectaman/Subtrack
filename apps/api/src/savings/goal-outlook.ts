import { addMonths, daysBetween, endOfMonth, startOfMonth, toIsoDate, type IsoDate } from '../common/dates.js';
import { Prisma, type SavingsGoal, type SavingsMovement } from '../generated/prisma/client.js';
import type { PlannedSaving } from '../planning/plan.js';

type Decimal = Prisma.Decimal;
export type GoalWithMovements = SavingsGoal & { movements: Pick<SavingsMovement, 'amount' | 'movedOn'>[] };

export const GOAL_STATUSES = ['REACHED', 'ON_TRACK', 'LATE', 'OVERDUE', 'OPEN'] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

const MAX_MONTHS = 600;
const sum = (movements: GoalWithMovements['movements']) => Prisma.Decimal.sum(0, ...movements.map(({ amount }) => amount));
const roundUp = (amount: Decimal) => amount.toDecimalPlaces(2, Prisma.Decimal.ROUND_UP);

export const savedIn = (goal: GoalWithMovements): Decimal => goal.initialAmount.add(sum(goal.movements));

export const savedThisMonth = (goal: GoalWithMovements, today: IsoDate): Decimal =>
  sum(goal.movements.filter(({ movedOn }) => toIsoDate(movedOn) >= startOfMonth(today)));

export function plannedSaving(goal: GoalWithMovements, today: IsoDate): PlannedSaving | null {
  if (!goal.monthlyContribution || goal.closedAt) return null;
  return {
    remaining: goal.target.sub(savedIn(goal)),
    monthly: goal.monthlyContribution,
    savedThisMonth: savedThisMonth(goal, today),
  };
}

export interface GoalOutlook {
  status: GoalStatus;
  /** Versement qui permet de tenir la date limite. */
  required: { monthly: Decimal; weekly: Decimal } | null;
  /** Fin du mois où l'objectif sera atteint au rythme prévu. */
  estimatedOn: IsoDate | null;
}

/** Nombre de fins de mois d'ici la date limite : autant de versements possibles, un au moins. */
function monthsUntil(deadline: IsoDate, today: IsoDate): number {
  let count = 0;
  while (endOfMonth(addMonths(startOfMonth(today), count)) <= deadline) count++;
  return Math.max(1, count);
}

export function goalOutlook(goal: GoalWithMovements, today: IsoDate): GoalOutlook {
  const remaining = goal.target.sub(savedIn(goal));
  if (remaining.lte(0)) return { status: 'REACHED', required: null, estimatedOn: null };

  const deadline = goal.deadline && toIsoDate(goal.deadline);
  const already = Prisma.Decimal.max(0, savedThisMonth(goal, today));
  const last = lastContribution(remaining, goal.monthlyContribution, already);
  const estimatedOn = last === null ? null : endOfMonth(addMonths(startOfMonth(today), last));
  if (!deadline) return { status: 'OPEN', required: null, estimatedOn };
  if (deadline < today) return { status: 'OVERDUE', required: null, estimatedOn };

  const months = monthsUntil(deadline, today);
  const required = {
    // Ce qui est déjà versé ce mois-ci fait partie du versement du mois.
    monthly: roundUp(remaining.add(already).div(months)),
    weekly: roundUp(remaining.div(Math.max(1, Math.floor(daysBetween(today, deadline) / 7)))),
  };
  if (!goal.monthlyContribution) return { status: 'OPEN', required, estimatedOn };
  return { status: last !== null && last < months ? 'ON_TRACK' : 'LATE', required, estimatedOn };
}

/** Rang du mois du dernier versement : 0 pour le mois en cours. */
function lastContribution(remaining: Decimal, monthly: Decimal | null, already: Decimal): number | null {
  if (!monthly) return null;
  const afterThisMonth = remaining.sub(Prisma.Decimal.max(0, monthly.sub(already)));
  const months = afterThisMonth.lte(0) ? 0 : afterThisMonth.div(monthly).ceil().toNumber();
  return months > MAX_MONTHS ? null : months;
}
