import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { compareWithLimits, hasIncome } from '../budget/budget.service.js';
import type { BudgetCategoryDto } from '../budget/budget.dto.js';
import { addMonths, fromIsoDate, monthOf, startOfMonth, toIsoDate, type IsoDate } from '../common/dates.js';
import { formatAmount, PRIMARY_CURRENCY } from '../common/money.js';
import { assertNotFuture } from '../common/settle-due.js';
import type { ConfirmDueDto } from '../common/validation.js';
import { Prisma, type Commitment } from '../generated/prisma/client.js';
import type { ReportedExpenseCategory } from '../generated/prisma/enums.js';
import {
  FORECAST_MONTHS,
  fromToday,
  monthOutlook,
  plannedSavings,
  project,
  projectionToJson,
  type Actuals,
  type Plan,
  type Projection,
} from '../planning/plan.js';
import { PlanningService, toPlannedItem } from '../planning/planning.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CommitmentDto, DecisionDto, SaveCommitmentDto, SimulationDto } from './commitments.dto.js';

@Injectable()
export class CommitmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planning: PlanningService,
  ) {}

  async list(userId: string): Promise<CommitmentDto[]> {
    const rows = await this.prisma.commitment.findMany({
      where: { userId },
      orderBy: [{ plannedOn: 'asc' }, { name: 'asc' }],
    });
    const today = this.planning.today();
    return rows.map((row) => toDto(row, today));
  }

  async create(userId: string, dto: SaveCommitmentDto): Promise<CommitmentDto> {
    const created = await this.prisma.commitment.create({ data: { ...toData(dto), userId } });
    return toDto(created, this.planning.today());
  }

  async replace(userId: string, id: string, dto: SaveCommitmentDto): Promise<void> {
    const current = await this.find(userId, id);
    const data = toData(dto);
    if (current.decided && data.intervalUnit) {
      throw new BadRequestException('Remettez cet engagement à l’étude avant de le rendre récurrent.');
    }
    await this.prisma.commitment.update({ where: { id }, data });
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.commitment.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
  }

  /**
   * Fait passer un engagement dans les prévisions. S'il est récurrent, il devient un
   * abonnement ou une dépense récurrente, pour n'exister qu'à un seul endroit.
   */
  async decide(userId: string, id: string): Promise<DecisionDto> {
    const commitment = await this.find(userId, id);
    const { name, category, amount, currency, plannedOn, intervalUnit, intervalCount, description: notes } = commitment;
    if (!intervalUnit || !intervalCount) {
      await this.prisma.commitment.update({ where: { id }, data: { decided: true } });
      return { kind: 'commitment', id };
    }

    const common = { userId, name, currency, intervalUnit, intervalCount, anchorDate: plannedOn, notes };
    return this.prisma.$transaction(async (tx): Promise<DecisionDto> => {
      // La suppression conditionnelle empêche un double clic de créer deux abonnements.
      const { count } = await tx.commitment.deleteMany({ where: { id } });
      if (count === 0) throw new ConflictException('Cet engagement a déjà été traité. Actualisez la page.');
      if (category === 'SUBSCRIPTIONS') {
        const upcoming = toIsoDate(plannedOn) > this.planning.today();
        const created = await tx.subscription.create({
          data: { ...common, category: 'OTHER', price: amount, nextPaymentDate: plannedOn, status: upcoming ? 'UPCOMING' : 'ACTIVE' },
        });
        return { kind: 'subscription', id: created.id };
      }
      const created = await tx.recurringExpense.create({
        data: { ...common, category, nature: 'FIXED', amount, nextDate: plannedOn, status: 'ACTIVE' },
      });
      return { kind: 'expense', id: created.id };
    });
  }

  /** Remet une dépense unique au rang d'hypothèse. */
  async reconsider(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.commitment.updateMany({ where: { id, userId }, data: { decided: false } });
    if (count === 0) throw notFound();
  }

  /** Enregistre la dépense réelle, puis retire l'engagement. */
  async confirmDue(userId: string, id: string, dto: ConfirmDueDto): Promise<void> {
    assertNotFuture(dto.settledOn, this.planning.today());
    const { name, category, currency, description } = await this.find(userId, id);
    await this.prisma.$transaction(async (tx) => {
      await this.settle(tx, userId, id, dto.dueDate);
      // Impossible en pratique : la saisie refuse un abonnement sans fréquence.
      if (category === 'SUBSCRIPTIONS') throw new BadRequestException('Un abonnement doit avoir une fréquence.');
      await tx.expense.create({
        data: {
          userId,
          name,
          category,
          nature: 'VARIABLE',
          currency,
          amount: dto.amount,
          spentOn: fromIsoDate(dto.settledOn),
          notes: description,
        },
      });
    });
  }

  /** La dépense n'a pas eu lieu : l'engagement est retiré sans rien enregistrer. */
  async skipDue(userId: string, id: string, dueDate: IsoDate): Promise<void> {
    await this.settle(this.prisma, userId, id, dueDate);
  }

  async simulate(userId: string, ids: string[]): Promise<SimulationDto> {
    const today = this.planning.today();
    const [plan, actuals, balance, commitments] = await Promise.all([
      this.planning.loadPlan(userId),
      this.planning.loadActuals(userId),
      this.planning.loadBalance(userId),
      this.prisma.commitment.findMany({ where: { userId, decided: false, id: { in: ids } } }),
    ]);
    const simulated = commitments
      .map(toPlannedItem)
      .map((item) => ({ ...item, schedule: fromToday(item.schedule, today) }));
    const included = simulated.filter(({ currency }) => currency === PRIMARY_CURRENCY);

    const scenario: Plan = { ...plan, items: [...plan.items, ...included] };
    const estimated = balance?.estimated ?? null;
    const before = project(plan, today, actuals, estimated);
    const after = project(scenario, today, actuals, estimated);
    const cost = totalSpending(project({ items: included, limits: new Map(), savings: [], cards: [] }, today, NOTHING, null));
    return {
      before: projectionToJson(before),
      after: projectionToJson(after),
      cost: formatAmount(cost),
      coveredByLimits: formatAmount(cost.sub(totalSpending(after).sub(totalSpending(before)))),
      limitsExceeded: exceededLimits(plan, scenario, today, actuals),
      plannedSavings: formatAmount(plannedSavings(plan)),
      hasIncome: hasIncome(plan),
      excludedCount: simulated.length - included.length,
    };
  }

  private async settle(tx: Prisma.TransactionClient, userId: string, id: string, dueDate: IsoDate): Promise<void> {
    const { count } = await tx.commitment.deleteMany({
      where: { id, userId, decided: true, plannedOn: fromIsoDate(dueDate) },
    });
    if (count === 0) throw new ConflictException('Cette échéance a déjà été traitée. Actualisez la page.');
  }

  private async find(userId: string, id: string): Promise<Commitment> {
    const commitment = await this.prisma.commitment.findFirst({ where: { id, userId } });
    if (!commitment) throw notFound();
    return commitment;
  }
}

const notFound = () => new NotFoundException('Cet engagement est introuvable.');

const NOTHING: Actuals = { received: new Prisma.Decimal(0), spent: new Prisma.Decimal(0), spentByCategory: new Map() };

const totalSpending = ({ months }: Projection) => Prisma.Decimal.sum(...months.map(({ spending }) => spending));

/** Limites respectées sans la simulation et dépassées avec elle, au mois le plus défavorable. */
function exceededLimits(plan: Plan, scenario: Plan, today: IsoDate, actuals: Actuals): BudgetCategoryDto[] {
  const worst = new Map<ReportedExpenseCategory, BudgetCategoryDto>();
  for (let index = 0; index <= FORECAST_MONTHS; index++) {
    const month = monthOf(addMonths(startOfMonth(today), index));
    const spent = index === 0 ? actuals.spentByCategory : new Map();
    const compare = (candidate: Plan) =>
      compareWithLimits(plan.limits, spent, monthOutlook(candidate, month, today, spent).scheduledByCategory);
    const respected = new Set(compare(plan).filter(({ status }) => status === 'OK').map(({ category }) => category));
    for (const row of compare(scenario)) {
      if (row.status === 'OK' || !respected.has(row.category)) continue;
      const known = worst.get(row.category);
      if (!known || Number(row.remaining) < Number(known.remaining)) worst.set(row.category, row);
    }
  }
  return [...worst.values()];
}

function toData(dto: SaveCommitmentDto) {
  if (!dto.intervalUnit !== !dto.intervalCount) {
    throw new BadRequestException('Indiquez une fréquence complète, ou aucune pour une dépense unique.');
  }
  if (dto.category === 'SUBSCRIPTIONS' && !dto.intervalUnit) {
    throw new BadRequestException('Un abonnement revient à intervalle régulier : choisissez une fréquence.');
  }
  return {
    name: dto.name,
    category: dto.category,
    amount: dto.amount,
    currency: dto.currency,
    plannedOn: fromIsoDate(dto.plannedOn),
    intervalUnit: dto.intervalUnit ?? null,
    intervalCount: dto.intervalCount ?? null,
    description: dto.description ?? null,
  };
}

const toDto = (row: Commitment, today: IsoDate): CommitmentDto => ({
  id: row.id,
  name: row.name,
  category: row.category,
  amount: formatAmount(row.amount),
  currency: row.currency,
  plannedOn: toIsoDate(row.plannedOn),
  intervalUnit: row.intervalUnit,
  intervalCount: row.intervalCount,
  decided: row.decided,
  isDue: toIsoDate(row.plannedOn) <= today,
  description: row.description,
});
