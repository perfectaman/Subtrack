import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { addMonths, fromIsoDate, optionalDate, optionalIsoDate, startOfMonth, toIsoDate, type IsoDate } from '../common/dates.js';
import { formatAmount } from '../common/money.js';
import { assertNotFuture } from '../common/settle-due.js';
import { Prisma } from '../generated/prisma/client.js';
import { contributions, FORECAST_MONTHS } from '../planning/plan.js';
import { PlanningService } from '../planning/planning.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { goalOutlook, plannedSaving, savedIn, savedThisMonth, type GoalWithMovements } from './goal-outlook.js';
import type { AddMovementDto, GoalDetailsDto, GoalDto, SavedMonthDto, SaveGoalDto, SavingsOverviewDto } from './savings.dto.js';

const sum = (amounts: Prisma.Decimal[]) => Prisma.Decimal.sum(0, ...amounts);
const notFound = () => new NotFoundException('Cet objectif est introuvable.');

@Injectable()
export class SavingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planning: PlanningService,
  ) {}

  async overview(userId: string): Promise<SavingsOverviewDto> {
    const goals = await this.prisma.savingsGoal.findMany({
      where: { userId },
      include: { movements: true },
      orderBy: [{ deadline: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }],
    });
    const today = this.planning.today();
    return {
      goals: goals.map((goal) => toDto(goal, today)),
      totalSaved: formatAmount(sum(goals.map(savedIn))),
      savedThisMonth: formatAmount(sum(goals.map((goal) => savedThisMonth(goal, today)))),
      projection: projectSavings(goals, today),
    };
  }

  async details(userId: string, id: string): Promise<GoalDetailsDto> {
    const goal = await this.prisma.savingsGoal.findFirst({
      where: { id, userId },
      include: { movements: { orderBy: [{ movedOn: 'desc' }, { createdAt: 'desc' }] } },
    });
    if (!goal) throw notFound();
    return {
      ...toDto(goal, this.planning.today()),
      movements: goal.movements.map(({ id, amount, movedOn }) => ({ id, amount: formatAmount(amount), movedOn: toIsoDate(movedOn) })),
    };
  }

  async create(userId: string, dto: SaveGoalDto): Promise<GoalDto> {
    const goal = await this.prisma.savingsGoal.create({ data: { ...toData(dto), userId }, include: { movements: true } });
    return toDto(goal, this.planning.today());
  }

  async replace(userId: string, id: string, dto: SaveGoalDto): Promise<void> {
    await this.change(userId, id, async (tx) => {
      await tx.savingsGoal.update({ where: { id }, data: toData(dto) });
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.savingsGoal.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
  }

  async setClosed(userId: string, id: string, closed: boolean): Promise<void> {
    const { count } = await this.prisma.savingsGoal.updateMany({ where: { id, userId }, data: { closedAt: closed ? new Date() : null } });
    if (count === 0) throw notFound();
  }

  async addMovement(userId: string, id: string, { type, amount, movedOn }: AddMovementDto): Promise<void> {
    assertNotFuture(movedOn, this.planning.today());
    const value = new Prisma.Decimal(amount);
    if (value.isZero()) throw new BadRequestException('Indiquez un montant supérieur à zéro.');
    await this.change(userId, id, async (tx, goal) => {
      if (goal.closedAt) throw new BadRequestException('Cet objectif est terminé. Rouvrez-le pour enregistrer un mouvement.');
      await tx.savingsMovement.create({
        data: { goalId: id, amount: type === 'DEPOSIT' ? value : value.neg(), movedOn: fromIsoDate(movedOn) },
      });
    });
  }

  async removeMovement(userId: string, id: string, movementId: string): Promise<void> {
    await this.change(userId, id, async (tx) => {
      const { count } = await tx.savingsMovement.deleteMany({ where: { id: movementId, goalId: id } });
      if (count === 0) throw new NotFoundException('Ce mouvement est introuvable.');
    });
  }

  /** Applique une modification puis l'annule si l'objectif devient négatif. */
  private async change(
    userId: string,
    id: string,
    apply: (tx: Prisma.TransactionClient, goal: { closedAt: Date | null }) => Promise<void>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Verrouille la ligne : deux retraits simultanés ne peuvent pas dépasser la somme épargnée.
      const [locked] = await tx.savingsGoal.updateManyAndReturn({ where: { id, userId }, data: { updatedAt: new Date() } });
      if (!locked) throw notFound();
      await apply(tx, locked);
      const goal = await tx.savingsGoal.findUniqueOrThrow({ where: { id }, include: { movements: true } });
      if (savedIn(goal).isNegative()) {
        throw new BadRequestException('Les retraits dépasseraient la somme épargnée pour cet objectif.');
      }
    });
  }
}

function projectSavings(goals: GoalWithMovements[], today: IsoDate): SavedMonthDto[] {
  const schedules = goals.flatMap((goal) => {
    const saving = plannedSaving(goal, today);
    return saving ? [contributions(saving, FORECAST_MONTHS + 1)] : [];
  });
  let saved = sum(goals.map(savedIn));
  return Array.from({ length: FORECAST_MONTHS + 1 }, (_, index) => {
    saved = schedules.reduce((total, amounts) => total.add(amounts[index] ?? 0), saved);
    return { month: addMonths(startOfMonth(today), index).slice(0, 7), saved: formatAmount(saved) };
  });
}

function toData(dto: SaveGoalDto) {
  if (Number(dto.target) === 0) throw new BadRequestException('Le montant cible doit être supérieur à zéro.');
  return {
    name: dto.name,
    kind: dto.kind,
    target: dto.target,
    initialAmount: dto.initialAmount ?? '0',
    deadline: optionalDate(dto.deadline),
    // Zéro revient à ne rien prévoir.
    monthlyContribution: Number(dto.monthlyContribution) ? dto.monthlyContribution : null,
    notes: dto.notes ?? null,
  };
}

function toDto(goal: GoalWithMovements, today: IsoDate): GoalDto {
  const saved = savedIn(goal);
  const { status, required, estimatedOn } = goalOutlook(goal, today);
  return {
    id: goal.id,
    name: goal.name,
    kind: goal.kind,
    target: formatAmount(goal.target),
    initialAmount: formatAmount(goal.initialAmount),
    saved: formatAmount(saved),
    remaining: formatAmount(Prisma.Decimal.max(0, goal.target.sub(saved))),
    percent: Prisma.Decimal.min(100, saved.div(goal.target).mul(100).floor()).toNumber(),
    deadline: optionalIsoDate(goal.deadline),
    monthlyContribution: goal.monthlyContribution && formatAmount(goal.monthlyContribution),
    status,
    requiredMonthly: required && formatAmount(required.monthly),
    requiredWeekly: required && formatAmount(required.weekly),
    estimatedOn,
    closed: goal.closedAt !== null,
    notes: goal.notes,
  };
}
