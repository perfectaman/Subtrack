import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { fromIsoDate, optionalIsoDate, todayIn, toIsoDate, withinMonth, type IsoDate, type MonthRange } from '../common/dates.js';
import { CurrencyTotals, formatAmount, PRIMARY_CURRENCY } from '../common/money.js';
import { monthlyAmount, occurrences, resolveAnchor } from '../common/recurrence.js';
import { dueScheduleOf, toRecurringData } from '../common/recurring.js';
import { advanceDue, assertNotFuture } from '../common/settle-due.js';
import type { ConfirmDueDto } from '../common/validation.js';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import type { Expense, Prisma, RecurringExpense } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { scheduleOf } from '../subscriptions/subscriptions.mapper.js';
import type {
  ExpenseDto,
  ExpenseOverviewDto,
  RecurringExpenseDto,
  ReportedExpenseCategory,
  SaveExpenseDto,
  SaveRecurringExpenseDto,
} from './expenses.dto.js';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async overview(userId: string, month: MonthRange): Promise<ExpenseOverviewDto> {
    const [recurring, subscriptions, expenses] = await Promise.all([
      this.prisma.recurringExpense.findMany({ where: { userId }, orderBy: [{ status: 'asc' }, { name: 'asc' }] }),
      this.prisma.subscription.findMany({ where: { userId, archivedAt: null } }),
      this.listExpenses(userId, month),
    ]);

    const spent = new CurrencyTotals();
    const spentFixed = new CurrencyTotals();
    const spentVariable = new CurrencyTotals();
    const categories = new Map<ReportedExpenseCategory, CurrencyTotals>();
    for (const { currency, amount, nature, category } of expenses) {
      spent.add(currency, amount);
      (nature === 'FIXED' ? spentFixed : spentVariable).add(currency, amount);
      categories.set(category, (categories.get(category) ?? new CurrencyTotals()).add(currency, amount));
    }

    const expected = new CurrencyTotals();
    const planned = [
      ...recurring.map((row) => ({ schedule: dueScheduleOf(row), currency: row.currency, amount: row.amount })),
      ...subscriptions.map((row) => ({ schedule: scheduleOf(row), currency: row.currency, amount: row.price })),
    ];
    for (const { schedule, currency, amount } of planned) {
      if (!schedule) continue;
      const due = occurrences(schedule, schedule.next, month.end).filter((date) => date >= month.start);
      expected.add(currency, amount.mul(due.length));
    }

    const today = this.today();
    return {
      month: month.start.slice(0, 7),
      recurring: recurring.map((row) => toRecurringDto(row, today)),
      expenses,
      spent: spent.toJSON(),
      expected: expected.toJSON(),
      spentFixed: spentFixed.toJSON(),
      spentVariable: spentVariable.toJSON(),
      byCategory: [...categories]
        .sort(([, a], [, b]) => b.get(PRIMARY_CURRENCY).cmp(a.get(PRIMARY_CURRENCY)))
        .map(([category, totals]) => ({ category, total: totals.toJSON() })),
    };
  }

  async createRecurring(userId: string, dto: SaveRecurringExpenseDto): Promise<void> {
    const data = toRecurringExpenseData(dto);
    await this.prisma.recurringExpense.create({ data: { ...data, userId, anchorDate: data.nextDate } });
  }

  async replaceRecurring(userId: string, id: string, dto: SaveRecurringExpenseDto): Promise<void> {
    const current = await this.findRecurring(userId, id);
    const data = toRecurringExpenseData(dto);
    await this.prisma.recurringExpense.update({
      where: { id },
      data: { ...data, anchorDate: resolveAnchor(current, data) },
    });
  }

  async removeRecurring(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.recurringExpense.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
  }

  /** Enregistre la dépense réelle, puis passe à la date suivante. */
  async confirmDue(userId: string, id: string, dto: ConfirmDueDto): Promise<void> {
    assertNotFuture(dto.settledOn, this.today());
    const recurring = await this.findRecurring(userId, id);
    const { name, category, nature, currency, paymentMethod, paymentLabel } = recurring;
    await this.prisma.$transaction(async (tx) => {
      await this.advance(tx, recurring, dto.dueDate);
      await tx.expense.create({
        data: {
          userId,
          recurringId: id,
          name,
          category,
          nature,
          currency,
          paymentMethod,
          paymentLabel,
          amount: dto.amount,
          spentOn: fromIsoDate(dto.settledOn),
        },
      });
    });
  }

  async skipDue(userId: string, id: string, dueDate: IsoDate): Promise<void> {
    await this.advance(this.prisma, await this.findRecurring(userId, id), dueDate);
  }

  async create(userId: string, dto: SaveExpenseDto): Promise<void> {
    await this.prisma.expense.create({ data: { ...this.toExpenseData(dto), userId } });
  }

  async replace(userId: string, id: string, dto: SaveExpenseDto): Promise<void> {
    const { count } = await this.prisma.expense.updateMany({ where: { id, userId }, data: this.toExpenseData(dto) });
    if (count === 0) throw notFound();
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.expense.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
  }

  /** Dépenses saisies et paiements d'abonnements du mois, du plus récent au plus ancien. */
  private async listExpenses(userId: string, month: MonthRange): Promise<ExpenseDto[]> {
    const [expenses, payments] = await Promise.all([
      this.prisma.expense.findMany({ where: { userId, spentOn: withinMonth(month) }, orderBy: { id: 'desc' } }),
      this.prisma.subscriptionPayment.findMany({
        where: { subscription: { userId }, paidOn: withinMonth(month) },
        include: { subscription: true },
      }),
    ]);
    return [
      ...expenses.map(toExpenseDto),
      ...payments.map(
        ({ id, amount, currency, paidOn, subscription }): ExpenseDto => ({
          id,
          name: subscription.name,
          category: 'SUBSCRIPTIONS',
          nature: 'FIXED',
          amount: formatAmount(amount),
          currency,
          spentOn: toIsoDate(paidOn),
          recurring: true,
          subscriptionId: subscription.id,
          paymentMethod: subscription.paymentMethod,
          paymentLabel: subscription.paymentLabel,
          notes: null,
        }),
      ),
    ].sort((a, b) => b.spentOn.localeCompare(a.spentOn));
  }

  private advance(tx: Prisma.TransactionClient, recurring: RecurringExpense, dueDate: IsoDate): Promise<void> {
    return advanceDue(dueScheduleOf(recurring), dueDate, (from, to) =>
      tx.recurringExpense.updateMany({ where: { id: recurring.id, nextDate: from }, data: { nextDate: to } }),
    );
  }

  private toExpenseData(dto: SaveExpenseDto) {
    assertNotFuture(dto.spentOn, this.today());
    return { ...toCommonData(dto), currency: dto.currency, spentOn: fromIsoDate(dto.spentOn) };
  }

  private async findRecurring(userId: string, id: string): Promise<RecurringExpense> {
    const recurring = await this.prisma.recurringExpense.findFirst({ where: { id, userId } });
    if (!recurring) throw notFound();
    return recurring;
  }

  private today(): IsoDate {
    return todayIn(this.config.timezone);
  }
}

const notFound = () => new NotFoundException('Cette dépense est introuvable.');

const toCommonData = (dto: SaveExpenseDto | SaveRecurringExpenseDto) => ({
  name: dto.name,
  category: dto.category,
  nature: dto.nature,
  amount: dto.amount,
  paymentMethod: dto.paymentMethod ?? null,
  paymentLabel: dto.paymentLabel ?? null,
  notes: dto.notes ?? null,
});

const toRecurringExpenseData = (dto: SaveRecurringExpenseDto) => ({ ...toCommonData(dto), ...toRecurringData(dto) });

const toExpenseDto = (expense: Expense): ExpenseDto => ({
  id: expense.id,
  name: expense.name,
  category: expense.category,
  nature: expense.nature,
  amount: formatAmount(expense.amount),
  currency: expense.currency,
  spentOn: toIsoDate(expense.spentOn),
  recurring: expense.recurringId !== null,
  subscriptionId: null,
  paymentMethod: expense.paymentMethod,
  paymentLabel: expense.paymentLabel,
  notes: expense.notes,
});

function toRecurringDto(row: RecurringExpense, today: IsoDate): RecurringExpenseDto {
  const next = dueScheduleOf(row)?.next;
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    nature: row.nature,
    amount: formatAmount(row.amount),
    currency: row.currency,
    intervalUnit: row.intervalUnit,
    intervalCount: row.intervalCount,
    status: row.status,
    nextDate: optionalIsoDate(row.nextDate),
    isDue: next !== undefined && next <= today,
    monthlyAmount: formatAmount(monthlyAmount(row.amount, { unit: row.intervalUnit, count: row.intervalCount })),
    paymentMethod: row.paymentMethod,
    paymentLabel: row.paymentLabel,
    notes: row.notes,
  };
}
