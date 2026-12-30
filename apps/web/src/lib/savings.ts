import { api } from './api';
import { formatCad, formatDate, formatMonth } from './format';

export const GOAL_KINDS = {
  EMERGENCY: 'Fonds d’urgence',
  PERSONAL: 'Épargne personnelle',
  HOME: 'Achat immobilier',
  CAR: 'Achat automobile',
  TRAVEL: 'Voyage',
  FAMILY: 'Projet familial',
  OTHER: 'Autre objectif',
};

/** Tous les montants de l'épargne sont en dollars canadiens. */
export interface Goal {
  id: string;
  name: string;
  kind: keyof typeof GOAL_KINDS;
  target: string;
  initialAmount: string;
  saved: string;
  remaining: string;
  percent: number;
  deadline: string | null;
  monthlyContribution: string | null;
  status: 'REACHED' | 'ON_TRACK' | 'LATE' | 'OVERDUE' | 'OPEN';
  requiredMonthly: string | null;
  requiredWeekly: string | null;
  estimatedOn: string | null;
  closed: boolean;
  notes: string | null;
}

export interface GoalDetails extends Goal {
  movements: { id: string; amount: string; movedOn: string }[];
}

export interface SavingsOverview {
  goals: Goal[];
  totalSaved: string;
  savedThisMonth: string;
  projection: { month: string; saved: string }[];
}

export const savingsQuery = {
  queryKey: ['savings'],
  queryFn: () => api<SavingsOverview>('/savings'),
};

export const goalQuery = (id: string) => ({
  queryKey: ['savings', id],
  queryFn: () => api<GoalDetails>(`/savings/goals/${id}`),
});

/** Où en est l'objectif, en une phrase. */
export function outlookText(goal: Goal): string {
  const { status, closed, remaining, deadline, monthlyContribution, requiredMonthly, estimatedOn } = goal;
  if (closed) return 'Terminé';
  if (status === 'REACHED') return 'Objectif atteint';
  if (status === 'OVERDUE' && deadline) return `Il manque ${formatCad(remaining)}, date limite passée depuis le ${formatDate(deadline)}`;
  if (requiredMonthly && deadline && status !== 'ON_TRACK') {
    return `${status === 'LATE' ? 'Il faudrait' : 'Il faut'} ${formatCad(requiredMonthly)} par mois d’ici le ${formatDate(deadline)}`;
  }
  if (!monthlyContribution) return 'Sans date limite ni versement prévu';
  const pace = `à ${formatCad(monthlyContribution)} par mois`;
  return estimatedOn ? `Atteint en ${formatMonth(estimatedOn.slice(0, 7))} ${pace}` : `Plus de 50 ans ${pace}`;
}
