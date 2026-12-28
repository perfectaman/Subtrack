import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { fromIsoDate, todayIn, type IsoDate } from '../common/dates.js';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { Prisma, type Subscription } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { nextOccurrence } from './billing.js';
import type {
  ConfirmDueDto,
  PaymentInputDto,
  SaveSubscriptionDto,
  SubscriptionDetailsDto,
  SubscriptionDto,
} from './subscriptions.dto.js';
import { scheduleOf, toPaymentDto, toSubscriptionDto } from './subscriptions.mapper.js';

const optionalDate = (date: IsoDate | null | undefined) => (date ? fromIsoDate(date) : null);

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async list(userId: string, archived: boolean): Promise<SubscriptionDto[]> {
    const subscriptions = await this.prisma.subscription.findMany({
      where: { userId, archivedAt: archived ? { not: null } : null },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    const today = this.today();
    return subscriptions.map((subscription) => toSubscriptionDto(subscription, today));
  }

  async get(userId: string, id: string): Promise<SubscriptionDetailsDto> {
    const subscription = await this.prisma.subscription.findFirst({
      where: { id, userId },
      include: { payments: { orderBy: { paidOn: 'desc' } } },
    });
    if (!subscription) throw this.notFound();
    return {
      ...toSubscriptionDto(subscription, this.today()),
      payments: subscription.payments.map(toPaymentDto),
    };
  }

  async create(userId: string, dto: SaveSubscriptionDto): Promise<SubscriptionDto> {
    const created = await this.prisma.subscription.create({
      data: { ...this.toData(dto), userId, anchorDate: optionalDate(dto.nextPaymentDate) },
    });
    return toSubscriptionDto(created, this.today());
  }

  async replace(userId: string, id: string, dto: SaveSubscriptionDto): Promise<SubscriptionDto> {
    const current = await this.find(userId, id);
    const data = this.toData(dto);
    const scheduleUnchanged =
      current.nextPaymentDate?.getTime() === data.nextPaymentDate?.getTime() &&
      current.intervalUnit === data.intervalUnit &&
      current.intervalCount === data.intervalCount;
    const updated = await this.prisma.subscription.update({
      where: { id },
      data: { ...data, anchorDate: scheduleUnchanged ? current.anchorDate : data.nextPaymentDate },
    });
    return toSubscriptionDto(updated, this.today());
  }

  async setArchived(userId: string, id: string, archived: boolean): Promise<void> {
    await this.find(userId, id);
    await this.prisma.subscription.update({
      where: { id },
      data: { archivedAt: archived ? new Date() : null },
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.subscription.deleteMany({ where: { id, userId } });
    if (count === 0) throw this.notFound();
  }

  async addPayment(userId: string, id: string, dto: PaymentInputDto): Promise<void> {
    const subscription = await this.find(userId, id);
    await this.guardDuplicate(this.createPayment(subscription, dto));
  }

  async removePayment(userId: string, id: string, paymentId: string): Promise<void> {
    const { count } = await this.prisma.subscriptionPayment.deleteMany({
      where: { id: paymentId, subscriptionId: id, subscription: { userId } },
    });
    if (count === 0) throw new NotFoundException('Ce paiement est introuvable.');
  }

  /** Enregistre le paiement réel de l'échéance, puis passe à la suivante. */
  async confirmDue(userId: string, id: string, dto: ConfirmDueDto): Promise<void> {
    const subscription = await this.find(userId, id);
    await this.guardDuplicate(
      this.prisma.$transaction(async (tx) => {
        await this.advance(tx, subscription, dto.dueDate);
        await this.createPayment(subscription, dto, tx);
      }),
    );
  }

  /** Passe à l'échéance suivante sans enregistrer de paiement. */
  async skipDue(userId: string, id: string, dueDate: IsoDate): Promise<void> {
    await this.advance(this.prisma, await this.find(userId, id), dueDate);
  }

  private async advance(
    tx: Prisma.TransactionClient,
    subscription: Subscription,
    dueDate: IsoDate,
  ): Promise<void> {
    const schedule = scheduleOf(subscription);
    const alreadySettled = new ConflictException("Cette échéance a déjà été traitée. Actualisez la page.");
    if (schedule?.next !== dueDate) throw alreadySettled;
    // La condition sur la date rend l'opération sûre en cas de double clic.
    const { count } = await tx.subscription.updateMany({
      where: { id: subscription.id, nextPaymentDate: fromIsoDate(dueDate) },
      data: { nextPaymentDate: fromIsoDate(nextOccurrence(schedule, dueDate)), status: 'ACTIVE' },
    });
    if (count === 0) throw alreadySettled;
  }

  private createPayment(
    { id, currency }: Subscription,
    { amount, paidOn }: PaymentInputDto,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    if (paidOn > this.today()) {
      throw new BadRequestException('Un paiement ne peut pas être daté dans le futur.');
    }
    return tx.subscriptionPayment.create({
      data: { subscriptionId: id, amount, currency, paidOn: fromIsoDate(paidOn) },
    });
  }

  private async guardDuplicate(operation: Promise<unknown>): Promise<void> {
    try {
      await operation;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Un paiement est déjà enregistré à cette date.');
      }
      throw error;
    }
  }

  /** Applique les règles entre champs propres à chaque statut. */
  private toData(dto: SaveSubscriptionDto) {
    const { status } = dto;
    const cancelled = status === 'CANCELLED';

    if ((status === 'ACTIVE' || status === 'UPCOMING') && !dto.nextPaymentDate) {
      throw new BadRequestException('Indiquez la date du prochain prélèvement.');
    }
    if (cancelled && !dto.cancellationConfirmedOn) {
      throw new BadRequestException(
        'Indiquez la date à laquelle le fournisseur a confirmé la résiliation.',
      );
    }
    if (cancelled && dto.cancellationConfirmedOn && dto.cancellationConfirmedOn > this.today()) {
      throw new BadRequestException('La confirmation du fournisseur ne peut pas être dans le futur.');
    }

    return {
      name: dto.name,
      category: dto.category,
      price: dto.price,
      currency: dto.currency,
      intervalUnit: dto.intervalUnit,
      intervalCount: dto.intervalCount,
      status,
      usage: dto.usage,
      startDate: optionalDate(dto.startDate),
      nextPaymentDate: cancelled ? null : optionalDate(dto.nextPaymentDate),
      cancellationConfirmedOn: cancelled ? optionalDate(dto.cancellationConfirmedOn) : null,
      endDate: cancelled ? optionalDate(dto.endDate) : null,
      paymentMethod: dto.paymentMethod ?? null,
      paymentLabel: dto.paymentLabel ?? null,
      url: dto.url ?? null,
      notes: dto.notes ?? null,
    };
  }

  private async find(userId: string, id: string): Promise<Subscription> {
    const subscription = await this.prisma.subscription.findFirst({ where: { id, userId } });
    if (!subscription) throw this.notFound();
    return subscription;
  }

  private notFound() {
    return new NotFoundException('Cet abonnement est introuvable.');
  }

  private today(): IsoDate {
    return todayIn(this.config.timezone);
  }
}
