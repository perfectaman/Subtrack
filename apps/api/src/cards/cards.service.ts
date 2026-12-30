import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { fromIsoDate, toIsoDate, type IsoDate } from '../common/dates.js';
import { formatAmount } from '../common/money.js';
import { nextOccurrence } from '../common/recurrence.js';
import { advanceDue, assertNotFuture } from '../common/settle-due.js';
import type { ConfirmDueDto } from '../common/validation.js';
import { Prisma, type CreditCard } from '../generated/prisma/client.js';
import { cardPayments } from '../planning/plan.js';
import { PlanningService } from '../planning/planning.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dueCardSchedule, minimumDue, plannedPayment, utilization, utilizationLevel } from './card-status.js';
import type { CardWithBalance } from './card-status.js';
import type {
  CardDetailsDto,
  CardDto,
  CardOverviewDto,
  CardPaymentInputDto,
  CardTotalsDto,
  CreateCardDto,
  SaveCardBalanceDto,
  SaveCardDto,
} from './cards.dto.js';

const SHOWN_CHARGES = 20;
const sum = (amounts: Prisma.Decimal[]) => Prisma.Decimal.sum(0, ...amounts);
const notFound = () => new NotFoundException('Cette carte est introuvable.');

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planning: PlanningService,
  ) {}

  async overview(userId: string): Promise<CardOverviewDto> {
    const cards = await this.planning.loadCards(userId);
    const today = this.planning.today();
    return {
      cards: cards.map((row) => toDto(row, today)),
      totals: totalsOf(cards.filter(({ card }) => !card.closedAt)),
    };
  }

  async details(userId: string, id: string): Promise<CardDetailsDto> {
    const [[row], payments, expenses, subscriptions] = await Promise.all([
      this.planning.loadCards(userId, { id }),
      this.prisma.creditCardPayment.findMany({ where: { cardId: id, card: { userId } }, orderBy: [{ paidOn: 'desc' }, { id: 'desc' }] }),
      this.prisma.expense.findMany({ where: { cardId: id, userId }, orderBy: [{ spentOn: 'desc' }, { id: 'desc' }], take: SHOWN_CHARGES }),
      this.prisma.subscriptionPayment.findMany({
        where: { cardId: id, subscription: { userId } },
        include: { subscription: true },
        orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
        take: SHOWN_CHARGES,
      }),
    ]);
    if (!row) throw notFound();
    return {
      ...toDto(row, this.planning.today()),
      payments: payments.map(({ id, amount, paidOn }) => ({ id, amount: formatAmount(amount), paidOn: toIsoDate(paidOn) })),
      charges: [
        ...expenses.map(({ id, name, amount, spentOn }) => ({ id, name, amount: formatAmount(amount), date: toIsoDate(spentOn) })),
        ...subscriptions.map(({ id, subscription, amount, paidOn }) => ({
          id,
          name: subscription.name,
          amount: formatAmount(amount),
          date: toIsoDate(paidOn),
        })),
      ]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, SHOWN_CHARGES),
    };
  }

  async create(userId: string, dto: CreateCardDto): Promise<CardDto> {
    const data = toData(dto);
    const card = await this.prisma.creditCard.create({
      data: { ...data, ...this.toBalance(dto), dueAnchor: data.nextDueDate, userId },
    });
    return toDto({ card, balance: card.recordedBalance }, this.planning.today());
  }

  async replace(userId: string, id: string, dto: SaveCardDto): Promise<void> {
    const current = await this.find(userId, id);
    const data = toData(dto);
    // Une date inchangée garde son ancre, sinon une échéance du 31 glisserait au 28.
    const dueAnchor = data.nextDueDate.getTime() === current.nextDueDate.getTime() ? current.dueAnchor : data.nextDueDate;
    await this.prisma.creditCard.update({ where: { id }, data: { ...data, dueAnchor } });
  }

  async saveBalance(userId: string, id: string, dto: SaveCardBalanceDto): Promise<void> {
    const { count } = await this.prisma.creditCard.updateMany({ where: { id, userId }, data: this.toBalance(dto) });
    if (count === 0) throw notFound();
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.creditCard.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
  }

  async setClosed(userId: string, id: string, closed: boolean): Promise<void> {
    const [row] = await this.planning.loadCards(userId, { id });
    if (!row) throw notFound();
    if (closed && row.balance.gt(0)) {
      throw new BadRequestException('Cette carte a encore un solde à payer. Fermez-la une fois le solde à zéro.');
    }
    // Une carte fermée quitte les prévisions : un prélèvement à venir y deviendrait invisible.
    const [subscriptions, expenses] = await Promise.all([
      this.prisma.subscription.count({ where: { cardId: id, archivedAt: null, status: { not: 'CANCELLED' } } }),
      this.prisma.recurringExpense.count({ where: { cardId: id, status: { not: 'ENDED' } } }),
    ]);
    if (closed && subscriptions + expenses > 0) {
      throw new BadRequestException(
        'Des abonnements ou des dépenses récurrentes sont encore payés avec cette carte. Changez d’abord leur moyen de paiement.',
      );
    }
    await this.prisma.creditCard.update({ where: { id }, data: { closedAt: closed ? new Date() : null } });
  }

  async addPayment(userId: string, id: string, dto: CardPaymentInputDto): Promise<void> {
    await this.find(userId, id);
    await this.pay(this.prisma, id, dto.amount, dto.paidOn);
  }

  async removePayment(userId: string, id: string, paymentId: string): Promise<void> {
    const { count } = await this.prisma.creditCardPayment.deleteMany({ where: { id: paymentId, cardId: id, card: { userId } } });
    if (count === 0) throw new NotFoundException('Ce paiement est introuvable.');
  }

  /** Enregistre le paiement réel, puis passe à l'échéance suivante. */
  async confirmDue(userId: string, id: string, dto: ConfirmDueDto): Promise<void> {
    const card = await this.find(userId, id);
    await this.prisma.$transaction(async (tx) => {
      await this.advance(tx, card, dto.dueDate);
      await this.pay(tx, id, dto.amount, dto.settledOn);
    });
  }

  async skipDue(userId: string, id: string, dueDate: IsoDate): Promise<void> {
    await this.advance(this.prisma, await this.find(userId, id), dueDate);
  }

  private async pay(tx: Prisma.TransactionClient, cardId: string, amount: string, paidOn: IsoDate): Promise<void> {
    assertNotFuture(paidOn, this.planning.today());
    if (Number(amount) === 0) throw new BadRequestException('Indiquez un montant supérieur à zéro.');
    await tx.creditCardPayment.create({ data: { cardId, amount, paidOn: fromIsoDate(paidOn) } });
  }

  /** Un paiement régularise aussi les échéances passées : on avance au-delà d'aujourd'hui. */
  private advance(tx: Prisma.TransactionClient, card: CreditCard, dueDate: IsoDate): Promise<void> {
    const schedule = dueCardSchedule(card);
    const today = this.planning.today();
    return advanceDue(schedule, dueDate, (from) =>
      tx.creditCard.updateMany({
        where: { id: card.id, nextDueDate: from },
        data: { nextDueDate: fromIsoDate(nextOccurrence(schedule, dueDate > today ? dueDate : today)) },
      }),
    );
  }

  private toBalance({ balance, asOf }: SaveCardBalanceDto) {
    assertNotFuture(asOf, this.planning.today());
    return { recordedBalance: balance, asOf: fromIsoDate(asOf), recordedAt: new Date() };
  }

  private async find(userId: string, id: string): Promise<CreditCard> {
    const card = await this.prisma.creditCard.findFirst({ where: { id, userId } });
    if (!card) throw notFound();
    return card;
  }
}

function toData(dto: SaveCardDto) {
  if (Number(dto.limit) === 0) throw new BadRequestException('La limite de crédit doit être supérieure à zéro.');
  if (dto.paymentMode === 'FIXED' && !Number(dto.fixedPayment)) {
    throw new BadRequestException('Indiquez le montant que vous prévoyez de payer chaque mois.');
  }
  return {
    bank: dto.bank,
    name: dto.name,
    limit: dto.limit,
    annualRate: dto.annualRate,
    minimumPayment: dto.minimumPayment,
    paymentMode: dto.paymentMode,
    fixedPayment: dto.paymentMode === 'FIXED' ? dto.fixedPayment : null,
    nextDueDate: fromIsoDate(dto.nextDueDate),
    statementDay: dto.statementDay ?? null,
    notes: dto.notes ?? null,
  };
}

function totalsOf(cards: CardWithBalance[]): CardTotalsDto {
  const limit = sum(cards.map(({ card }) => card.limit));
  const balance = sum(cards.map((row) => row.balance));
  const used = utilization(balance, limit);
  return {
    limit: formatAmount(limit),
    balance: formatAmount(balance),
    available: formatAmount(limit.sub(balance)),
    utilization: used.toDecimalPlaces(1).toNumber(),
    level: utilizationLevel(used),
    minimumPayments: formatAmount(sum(cards.map(minimumDue))),
  };
}

function toDto({ card, balance }: CardWithBalance, today: IsoDate): CardDto {
  const used = utilization(balance, card.limit);
  const schedule = dueCardSchedule(card);
  const planned = { id: card.id, name: card.name, balance, payment: plannedPayment(card), schedule };
  const [next] = cardPayments(planned, today, schedule.next);
  return {
    id: card.id,
    bank: card.bank,
    name: card.name,
    limit: formatAmount(card.limit),
    balance: formatAmount(balance),
    recordedBalance: formatAmount(card.recordedBalance),
    asOf: toIsoDate(card.asOf),
    available: formatAmount(card.limit.sub(balance)),
    utilization: used.toDecimalPlaces(1).toNumber(),
    level: utilizationLevel(used),
    annualRate: formatAmount(card.annualRate),
    monthlyInterest: formatAmount(Prisma.Decimal.max(0, balance).mul(card.annualRate).div(1200)),
    minimumPayment: formatAmount(card.minimumPayment),
    paymentMode: card.paymentMode,
    fixedPayment: card.fixedPayment && formatAmount(card.fixedPayment),
    nextDueDate: schedule.next,
    nextPayment: next ? formatAmount(next.amount) : null,
    isDue: !card.closedAt && next !== undefined && schedule.next <= today,
    statementDay: card.statementDay,
    notes: card.notes,
    closed: card.closedAt !== null,
  };
}
