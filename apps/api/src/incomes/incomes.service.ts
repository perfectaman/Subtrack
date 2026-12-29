import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { fromIsoDate, optionalIsoDate, todayIn, toIsoDate, withinMonth, type IsoDate, type MonthRange } from '../common/dates.js';
import { CurrencyTotals, formatAmount } from '../common/money.js';
import { annualAmount, monthlyAmount, occurrences, resolveAnchor } from '../common/recurrence.js';
import { dueScheduleOf, toRecurringData } from '../common/recurring.js';
import { advanceDue, assertNotFuture } from '../common/settle-due.js';
import type { ConfirmDueDto } from '../common/validation.js';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import type { IncomeReceipt, IncomeSource, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ESTIMATE_SAMPLE, estimateIncome, type IncomeEstimate } from './income-estimate.js';
import type {
  IncomeOverviewDto,
  IncomeReceiptDto,
  IncomeSourceDto,
  SaveIncomeReceiptDto,
  SaveIncomeSourceDto,
} from './incomes.dto.js';

@Injectable()
export class IncomesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Sources accompagnées de leur estimation, aussi utilisées par le dashboard. */
  async listEstimated(userId: string): Promise<{ source: IncomeSource; estimate: IncomeEstimate }[]> {
    const sources = await this.prisma.incomeSource.findMany({
      where: { userId },
      include: { receipts: { orderBy: [{ receivedOn: 'desc' }, { id: 'desc' }], take: ESTIMATE_SAMPLE } },
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
    });
    return sources.map(({ receipts, ...source }) => ({ source, estimate: estimateIncome(source, receipts) }));
  }

  async overview(userId: string, month: MonthRange): Promise<IncomeOverviewDto> {
    const [sources, receipts] = await Promise.all([
      this.listEstimated(userId),
      this.prisma.incomeReceipt.findMany({
        where: { userId, receivedOn: withinMonth(month) },
        orderBy: [{ receivedOn: 'desc' }, { id: 'desc' }],
      }),
    ]);

    const received = new CurrencyTotals();
    for (const { currency, amount } of receipts) received.add(currency, amount);

    const expected = new CurrencyTotals();
    const monthlyNet = new CurrencyTotals();
    const annualNet = new CurrencyTotals();
    let grossOnlyCount = 0;
    for (const { source, estimate } of sources) {
      const schedule = dueScheduleOf(source);
      if (!schedule) continue;
      if (estimate.kind === 'GROSS') {
        grossOnlyCount++;
        continue;
      }
      monthlyNet.add(source.currency, monthlyAmount(estimate.amount, schedule.interval));
      annualNet.add(source.currency, annualAmount(estimate.amount, schedule.interval));
      const due = occurrences(schedule, schedule.next, month.end).filter((date) => date >= month.start);
      expected.add(source.currency, estimate.amount.mul(due.length));
    }

    const today = this.today();
    return {
      month: month.start.slice(0, 7),
      sources: sources.map(({ source, estimate }) => this.toSourceDto(source, estimate, today)),
      receipts: receipts.map(toReceiptDto),
      received: received.toJSON(),
      expected: expected.toJSON(),
      monthlyNet: monthlyNet.toJSON(),
      annualNet: annualNet.toJSON(),
      grossOnlyCount,
    };
  }

  async createSource(userId: string, dto: SaveIncomeSourceDto): Promise<void> {
    const data = this.toSourceData(dto);
    await this.prisma.incomeSource.create({ data: { ...data, userId, anchorDate: data.nextDate } });
  }

  async replaceSource(userId: string, id: string, dto: SaveIncomeSourceDto): Promise<void> {
    const current = await this.findSource(userId, id);
    const data = this.toSourceData(dto);
    await this.prisma.incomeSource.update({
      where: { id },
      data: { ...data, anchorDate: resolveAnchor(current, data) },
    });
  }

  async removeSource(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.incomeSource.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
  }

  /** Enregistre la somme réellement reçue, puis passe à la date suivante. */
  async confirmDue(userId: string, id: string, dto: ConfirmDueDto): Promise<void> {
    assertNotFuture(dto.settledOn, this.today());
    const source = await this.findSource(userId, id);
    const { name, type, currency } = source;
    await this.prisma.$transaction(async (tx) => {
      await this.advance(tx, source, dto.dueDate);
      await tx.incomeReceipt.create({
        data: { userId, sourceId: id, name, type, currency, amount: dto.amount, receivedOn: fromIsoDate(dto.settledOn) },
      });
    });
  }

  async skipDue(userId: string, id: string, dueDate: IsoDate): Promise<void> {
    await this.advance(this.prisma, await this.findSource(userId, id), dueDate);
  }

  async createReceipt(userId: string, dto: SaveIncomeReceiptDto): Promise<void> {
    await this.prisma.incomeReceipt.create({ data: { ...this.toReceiptData(dto), userId } });
  }

  async replaceReceipt(userId: string, id: string, dto: SaveIncomeReceiptDto): Promise<void> {
    const { count } = await this.prisma.incomeReceipt.updateMany({
      where: { id, userId },
      data: this.toReceiptData(dto),
    });
    if (count === 0) throw notFound();
  }

  async removeReceipt(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.incomeReceipt.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
  }

  private advance(tx: Prisma.TransactionClient, source: IncomeSource, dueDate: IsoDate): Promise<void> {
    return advanceDue(dueScheduleOf(source), dueDate, (from, to) =>
      tx.incomeSource.updateMany({ where: { id: source.id, nextDate: from }, data: { nextDate: to } }),
    );
  }

  private toSourceData(dto: SaveIncomeSourceDto) {
    return {
      ...toRecurringData(dto),
      name: dto.name,
      type: dto.type,
      payer: dto.payer ?? null,
      amount: dto.amount,
      amountKind: dto.amountKind,
      variableAmount: dto.variableAmount,
      notes: dto.notes ?? null,
    };
  }

  private toReceiptData(dto: SaveIncomeReceiptDto) {
    assertNotFuture(dto.receivedOn, this.today());
    return {
      name: dto.name,
      type: dto.type,
      amount: dto.amount,
      currency: dto.currency,
      receivedOn: fromIsoDate(dto.receivedOn),
      notes: dto.notes ?? null,
    };
  }

  private toSourceDto(source: IncomeSource, estimate: IncomeEstimate, today: IsoDate): IncomeSourceDto {
    const next = dueScheduleOf(source)?.next;
    return {
      id: source.id,
      name: source.name,
      type: source.type,
      payer: source.payer,
      amount: formatAmount(source.amount),
      amountKind: source.amountKind,
      variableAmount: source.variableAmount,
      currency: source.currency,
      intervalUnit: source.intervalUnit,
      intervalCount: source.intervalCount,
      status: source.status,
      nextDate: optionalIsoDate(source.nextDate),
      isDue: next !== undefined && next <= today,
      estimate: { ...estimate, amount: formatAmount(estimate.amount) },
      notes: source.notes,
    };
  }

  private async findSource(userId: string, id: string): Promise<IncomeSource> {
    const source = await this.prisma.incomeSource.findFirst({ where: { id, userId } });
    if (!source) throw notFound();
    return source;
  }

  private today(): IsoDate {
    return todayIn(this.config.timezone);
  }
}

const notFound = () => new NotFoundException('Ce revenu est introuvable.');

const toReceiptDto = (receipt: IncomeReceipt): IncomeReceiptDto => ({
  id: receipt.id,
  sourceId: receipt.sourceId,
  name: receipt.name,
  type: receipt.type,
  amount: formatAmount(receipt.amount),
  currency: receipt.currency,
  receivedOn: toIsoDate(receipt.receivedOn),
  notes: receipt.notes,
});
