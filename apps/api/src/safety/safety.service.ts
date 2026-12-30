import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { hasIncome } from '../budget/budget.service.js';
import { minimumDue } from '../cards/card-status.js';
import { fromIsoDate, toIsoDate } from '../common/dates.js';
import { formatAmount, PRIMARY_CURRENCY } from '../common/money.js';
import { datesUntil, monthlyAmount } from '../common/recurrence.js';
import { assertNotFuture } from '../common/settle-due.js';
import { Prisma, type LiquidAsset, type SafetySettings } from '../generated/prisma/client.js';
import { ReportedExpenseCategory } from '../generated/prisma/enums.js';
import { project, type Plan } from '../planning/plan.js';
import { PlanningService } from '../planning/planning.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { savedIn, type GoalWithMovements } from '../savings/goal-outlook.js';
import {
  autonomy,
  continuesWithoutJob,
  daysGained,
  EMERGENCY_TIERS,
  emergencyTier,
  isEssentialCategory,
  isEssentialSubscription,
  missingCategories,
  SCENARIOS,
  type Autonomy,
  type ExpenseLine,
  type Obligation,
  type Situation,
} from './autonomy.js';
import type {
  AutonomyDto,
  ContinuingIncomeDto,
  EmergencyFundDto,
  LiquidAssetDto,
  SafetyOverviewDto,
  SafetySummaryDto,
  SaveAssetDto,
  SaveEmergencyFundDto,
  SaveEssentialDto,
  SaveSafetySettingsDto,
  SimulationQueryDto,
} from './safety.dto.js';

const FUND_NAME = "Fonds d'urgence";
const sum = (amounts: Prisma.Decimal[]) => Prisma.Decimal.sum(0, ...amounts);
const byId = <Row extends { id: string }>(rows: Row[]) => new Map(rows.map((row) => [row.id, row]));
const defaults = { emergencyMonths: 3, variableReduction: 20, notApplicable: [] } satisfies Omit<SafetySettings, 'userId'>;

@Injectable()
export class SafetyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planning: PlanningService,
  ) {}

  async overview(userId: string): Promise<SafetyOverviewDto> {
    const { situation, settings, known, incomes, balance, assets, goals, cardDebt, plan } = await this.load(userId);
    const essentials = sum(situation.lines.filter(({ essential }) => essential).map(({ monthly }) => monthly));
    return {
      scenarios: SCENARIOS.map((scenario) => toAutonomyDto(autonomy(situation, scenario))),
      lines: situation.lines
        .toSorted((a, b) => b.monthly.cmp(a.monthly))
        .map((line) => ({ ...line, monthly: formatAmount(line.monthly), daysGained: daysGained(situation, line) })),
      essentialMonthly: formatAmount(essentials),
      obligations: situation.obligations
        .toSorted((a, b) => a.date.localeCompare(b.date))
        .map((obligation) => ({ ...obligation, amount: formatAmount(obligation.amount) })),
      liquidity: {
        account: balance && formatAmount(balance.estimated),
        accountAsOf: balance && balance.asOf,
        assets: assets.map(toAssetDto),
        goals: goals.map((goal) => ({
          id: goal.id,
          name: goal.name,
          isEmergency: goal.kind === 'EMERGENCY',
          amount: formatAmount(savedIn(goal)),
          liquid: goal.liquid,
        })),
        total: situation.liquid && formatAmount(situation.liquid),
      },
      incomes,
      emergencyFund: await this.emergencyFund(userId, plan, goals, essentials, settings.emergencyMonths),
      variableReduction: settings.variableReduction,
      notApplicable: settings.notApplicable,
      missing: missingCategories(known, settings.notApplicable),
      cardDebt: formatAmount(cardDebt),
      hasOtherCurrencies: plan.items.some(({ kind, currency }) => kind !== 'income' && currency !== PRIMARY_CURRENCY),
    };
  }

  async summary(userId: string): Promise<SafetySummaryDto> {
    const { scenarios, emergencyFund, missing } = await this.overview(userId);
    const [essential] = scenarios;
    if (!essential) throw new Error('Scénario essentiel absent.');
    return {
      autonomy: essential,
      emergencyMonths: emergencyFund.coveredMonths,
      emergencyTarget: emergencyFund.targetMonths,
      missingCount: missing.length,
    };
  }

  /** Même calcul avec d'autres hypothèses. Rien n'est enregistré. */
  async simulate(userId: string, { cash, monthly, reduction }: SimulationQueryDto): Promise<AutonomyDto[]> {
    const { situation } = await this.load(userId);
    const extra: ExpenseLine = {
      kind: 'expense',
      id: 'simulation',
      name: 'Simulation',
      category: 'OTHER',
      nature: 'FIXED',
      monthly: new Prisma.Decimal(monthly),
      essential: true,
    };
    const simulated: Situation = {
      ...situation,
      liquid: situation.liquid || Number(cash) ? (situation.liquid ?? new Prisma.Decimal(0)).add(cash) : null,
      lines: [...situation.lines, extra],
      reduction: reduction ?? situation.reduction,
    };
    return SCENARIOS.map((scenario) => toAutonomyDto(autonomy(simulated, scenario)));
  }

  async saveSettings(userId: string, { variableReduction, notApplicable }: SaveSafetySettingsDto): Promise<void> {
    const data = { variableReduction, notApplicable };
    await this.prisma.safetySettings.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  }

  async saveEssential(userId: string, { kind, id, essential }: SaveEssentialDto): Promise<void> {
    const data = { essential };
    let count = 0;
    if (kind === 'limit') {
      const category = Object.values(ReportedExpenseCategory).find((value) => value === id);
      if (category) ({ count } = await this.prisma.budgetLimit.updateMany({ where: { userId, category }, data }));
    } else if (UUID.test(id)) {
      ({ count } =
        kind === 'expense'
          ? await this.prisma.recurringExpense.updateMany({ where: { id, userId }, data })
          : await this.prisma.subscription.updateMany({ where: { id, userId }, data }));
    }
    if (count === 0) throw new NotFoundException('Cette dépense est introuvable.');
  }

  async saveContinues(userId: string, id: string, continues: boolean): Promise<void> {
    const { count } = await this.prisma.incomeSource.updateMany({ where: { id, userId }, data: { continues } });
    if (count === 0) throw new NotFoundException('Ce revenu est introuvable.');
  }

  async saveLiquid(userId: string, id: string, liquid: boolean): Promise<void> {
    const { count } = await this.prisma.savingsGoal.updateMany({ where: { id, userId }, data: { liquid } });
    if (count === 0) throw new NotFoundException('Cet objectif est introuvable.');
  }

  async createAsset(userId: string, dto: SaveAssetDto): Promise<LiquidAssetDto> {
    return toAssetDto(await this.prisma.liquidAsset.create({ data: { ...this.toAssetData(dto), userId } }));
  }

  async replaceAsset(userId: string, id: string, dto: SaveAssetDto): Promise<void> {
    const { count } = await this.prisma.liquidAsset.updateMany({ where: { id, userId }, data: this.toAssetData(dto) });
    if (count === 0) throw assetNotFound();
  }

  async removeAsset(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.liquidAsset.deleteMany({ where: { id, userId } });
    if (count === 0) throw assetNotFound();
  }

  /** Fixe la cible du fonds d'urgence d'après les dépenses essentielles du moment. */
  async saveEmergencyFund(userId: string, { months, monthlyContribution }: SaveEmergencyFundDto): Promise<void> {
    const { situation, goals } = await this.load(userId);
    const target = autonomy(situation, 'ESSENTIAL').expenses.mul(months).toDecimalPlaces(2);
    if (target.lte(0)) throw new BadRequestException('Enregistrez d’abord vos dépenses essentielles : elles fixent la cible du fonds.');
    const [fund, ...others] = goals.filter(({ kind }) => kind === 'EMERGENCY');
    if (others.length > 0) {
      throw new ConflictException('Vous avez plusieurs fonds d’urgence. Modifiez leur cible dans Épargne, ou gardez-en un seul.');
    }
    // Sans indication, le versement déjà prévu est conservé.
    const contribution =
      monthlyContribution === undefined ? {} : { monthlyContribution: Number(monthlyContribution) ? monthlyContribution : null };
    await this.prisma.$transaction([
      fund
        ? this.prisma.savingsGoal.update({ where: { id: fund.id }, data: { target, ...contribution } })
        : this.prisma.savingsGoal.create({ data: { userId, name: FUND_NAME, kind: 'EMERGENCY', target, ...contribution } }),
      this.prisma.safetySettings.upsert({
        where: { userId },
        create: { userId, emergencyMonths: months },
        update: { emergencyMonths: months },
      }),
    ]);
  }

  private async emergencyFund(
    userId: string,
    plan: Plan,
    goals: GoalWithMovements[],
    essentials: Prisma.Decimal,
    targetMonths: number,
  ): Promise<EmergencyFundDto> {
    const today = this.planning.today();
    const funds = goals.filter(({ kind }) => kind === 'EMERGENCY');
    const saved = sum(funds.map(savedIn));
    const planned = sum(funds.map(({ monthlyContribution }) => monthlyContribution ?? new Prisma.Decimal(0)));
    let capacity: Prisma.Decimal | null = null;
    if (hasIncome(plan)) {
      const { savingsCapacity } = project(plan, today, await this.planning.loadActuals(userId), null);
      const others = goals.filter(({ kind, target }) => kind !== 'EMERGENCY' && target.gt(0));
      capacity = savingsCapacity.sub(
        sum(others.map((goal) => (goal.target.gt(savedIn(goal)) && goal.monthlyContribution) || new Prisma.Decimal(0))),
      );
    }
    const rate = { capacity, planned: planned.isZero() ? null : planned };
    return {
      saved: formatAmount(saved),
      coveredMonths: essentials.isZero() ? null : saved.div(essentials).toDecimalPlaces(1, Prisma.Decimal.ROUND_DOWN).toNumber(),
      goalCount: funds.length,
      goalTarget: funds.length > 0 ? formatAmount(sum(funds.map(({ target }) => target))) : null,
      plannedMonthly: rate.planned && formatAmount(rate.planned),
      targetMonths,
      tiers: EMERGENCY_TIERS.map((months) => {
        const tier = emergencyTier(months, essentials, saved, rate, today);
        return {
          ...tier,
          target: formatAmount(tier.target),
          remaining: formatAmount(tier.remaining),
          recommendedMonthly: tier.recommendedMonthly && formatAmount(tier.recommendedMonthly),
        };
      }),
    };
  }

  private async load(userId: string) {
    const today = this.planning.today();
    const where = { userId };
    const [plan, balance, cards, recurringRows, subscriptionRows, limits, sources, assets, goals, saved] = await Promise.all([
      this.planning.loadPlan(userId),
      this.planning.loadBalance(userId),
      this.planning.loadCards(userId, { closedAt: null }),
      this.prisma.recurringExpense.findMany({ where }),
      this.prisma.subscription.findMany({ where }),
      this.prisma.budgetLimit.findMany({ where }),
      this.prisma.incomeSource.findMany({ where }),
      this.prisma.liquidAsset.findMany({ where, orderBy: { name: 'asc' } }),
      this.prisma.savingsGoal.findMany({ where: { userId, closedAt: null }, include: { movements: true }, orderBy: { name: 'asc' } }),
      this.prisma.safetySettings.findUnique({ where }),
    ]);
    const settings = saved ?? defaults;
    const recurring = byId(recurringRows);
    const subscriptions = byId(subscriptionRows);
    const incomeSources = byId(sources);

    const lines: ExpenseLine[] = [];
    const obligations: Obligation[] = [];
    const incomes: ContinuingIncomeDto[] = [];
    const known = new Set<ReportedExpenseCategory>();
    let income = new Prisma.Decimal(0);

    for (const { kind, id, name, currency, amount, isGross, category, schedule } of plan.items) {
      if (currency !== PRIMARY_CURRENCY || isGross) continue;
      const monthly = schedule.interval ? monthlyAmount(amount, schedule.interval) : null;
      if (kind === 'income') {
        const source = incomeSources.get(id);
        if (!source || !monthly) continue;
        const continues = source.continues ?? continuesWithoutJob(source.type);
        incomes.push({ id, name, monthly: formatAmount(monthly), continues });
        if (continues) income = income.add(monthly);
        continue;
      }
      if (!category) continue;
      if (monthly) {
        const expense = recurring.get(id);
        const subscription = subscriptions.get(id);
        const essential = subscription
          ? (subscription.essential ?? isEssentialSubscription(subscription.category))
          : (expense?.essential ?? isEssentialCategory(category));
        lines.push({ kind: subscription ? 'subscription' : 'expense', id, name, category, nature: expense?.nature ?? 'FIXED', monthly, essential });
        if (monthly.gt(0)) known.add(category);
        if (subscription?.category === 'PHONE' || subscription?.category === 'INTERNET') known.add(subscription.category);
      } else if (schedule.next > today) {
        obligations.push({ name, amount, date: schedule.next, essential: isEssentialCategory(category) });
      }
      // Une échéance passée sans confirmation reste due, même pour une dépense facultative.
      const overdue = datesUntil(schedule, today).length;
      if (overdue > 0) obligations.push({ name, amount: amount.mul(overdue), date: schedule.next, essential: true });
    }

    for (const { category, amount, essential } of limits) {
      const scheduled = sum(lines.filter((line) => line.kind !== 'limit' && line.category === category).map(({ monthly }) => monthly));
      if (amount.gt(0)) known.add(category);
      if (amount.lte(scheduled)) continue;
      lines.push({
        kind: 'limit',
        id: category,
        name: 'Limite de budget',
        category,
        nature: 'VARIABLE',
        monthly: amount.sub(scheduled),
        essential: essential ?? isEssentialCategory(category),
      });
    }

    for (const row of cards) {
      const { card } = row;
      const minimum = minimumDue(row);
      if (minimum.isZero()) continue;
      const name = `${card.bank} ${card.name}`;
      lines.push({ kind: 'card', id: card.id, name, category: 'DEBT', nature: 'FIXED', monthly: minimum, essential: true });
      const date = toIsoDate(card.nextDueDate);
      if (date <= today) obligations.push({ name, amount: minimum, date, essential: true });
    }

    const amounts = [
      ...(balance ? [balance.estimated] : []),
      ...assets.map(({ amount }) => amount),
      ...goals.filter(({ liquid }) => liquid).map(savedIn),
    ];
    const situation: Situation = {
      today,
      liquid: amounts.length > 0 ? sum(amounts) : null,
      lines,
      obligations,
      income,
      reduction: settings.variableReduction,
    };
    const cardDebt = Prisma.Decimal.max(0, sum(cards.map((row) => row.balance)));
    return { situation, settings, known, incomes, balance, assets, goals, cardDebt, plan };
  }

  private toAssetData({ name, kind, amount, asOf }: SaveAssetDto) {
    assertNotFuture(asOf, this.planning.today());
    return { name, kind, amount, asOf: fromIsoDate(asOf) };
  }
}

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;
const assetNotFound = () => new NotFoundException('Ce compte est introuvable.');

const toAssetDto = ({ id, name, kind, amount, asOf }: LiquidAsset): LiquidAssetDto => ({
  id,
  name,
  kind,
  amount: formatAmount(amount),
  asOf: toIsoDate(asOf),
});

const toAutonomyDto = ({ expenses, need, obligations, ...result }: Autonomy): AutonomyDto => ({
  ...result,
  expenses: formatAmount(expenses),
  need: formatAmount(need),
  obligations: formatAmount(obligations),
});
