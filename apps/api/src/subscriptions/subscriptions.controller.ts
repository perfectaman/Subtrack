import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiCreatedResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import { ConfirmDueDto, SettleDueDto } from '../common/validation.js';
import type { User } from '../generated/prisma/client.js';
import {
  PaymentInputDto,
  SaveSubscriptionDto,
  SubscriptionDetailsDto,
  SubscriptionDto,
} from './subscriptions.dto.js';
import { SubscriptionsService } from './subscriptions.service.js';

const Id = () => Param('id', ParseUUIDPipe);

@ApiTags('Abonnements')
@ApiCookieAuth()
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  @ApiOperation({ summary: 'Liste les abonnements courants ou archivés' })
  @ApiQuery({ name: 'archived', required: false, type: Boolean })
  @ApiOkResponse({ type: [SubscriptionDto] })
  list(
    @CurrentUser() user: User,
    @Query('archived', new ParseBoolPipe({ optional: true })) archived = false,
  ): Promise<SubscriptionDto[]> {
    return this.subscriptions.list(user.id, archived);
  }

  @Get(':id')
  @ApiOperation({ summary: "Détail d'un abonnement et historique de ses paiements" })
  @ApiOkResponse({ type: SubscriptionDetailsDto })
  get(@CurrentUser() user: User, @Id() id: string): Promise<SubscriptionDetailsDto> {
    return this.subscriptions.get(user.id, id);
  }

  @Post()
  @ApiOperation({ summary: 'Ajoute un abonnement' })
  @ApiCreatedResponse({ type: SubscriptionDto })
  create(@CurrentUser() user: User, @Body() dto: SaveSubscriptionDto): Promise<SubscriptionDto> {
    return this.subscriptions.create(user.id, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: "Remplace toutes les informations d'un abonnement" })
  @ApiOkResponse({ type: SubscriptionDto })
  replace(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body() dto: SaveSubscriptionDto,
  ): Promise<SubscriptionDto> {
    return this.subscriptions.replace(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete(':id')
  @ApiOperation({ summary: 'Supprime définitivement un abonnement et son historique' })
  remove(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.subscriptions.remove(user.id, id);
  }

  @HttpCode(204)
  @Post(':id/archive')
  @ApiOperation({ summary: 'Archive un abonnement en conservant son historique' })
  archive(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.subscriptions.setArchived(user.id, id, true);
  }

  @HttpCode(204)
  @Post(':id/restore')
  @ApiOperation({ summary: 'Désarchive un abonnement' })
  restore(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.subscriptions.setArchived(user.id, id, false);
  }

  @HttpCode(204)
  @Post(':id/confirm-due')
  @ApiOperation({ summary: "Confirme le paiement de l'échéance en cours et passe à la suivante" })
  confirmDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: ConfirmDueDto): Promise<void> {
    return this.subscriptions.confirmDue(user.id, id, dto);
  }

  @HttpCode(204)
  @Post(':id/skip-due')
  @ApiOperation({ summary: "Passe à l'échéance suivante sans enregistrer de paiement" })
  skipDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: SettleDueDto): Promise<void> {
    return this.subscriptions.skipDue(user.id, id, dto.dueDate);
  }

  @HttpCode(204)
  @Post(':id/payments')
  @ApiOperation({ summary: "Ajoute un paiement passé à l'historique, sans changer l'échéance" })
  addPayment(@CurrentUser() user: User, @Id() id: string, @Body() dto: PaymentInputDto): Promise<void> {
    return this.subscriptions.addPayment(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete(':id/payments/:paymentId')
  @ApiOperation({ summary: "Retire un paiement de l'historique" })
  removePayment(
    @CurrentUser() user: User,
    @Id() id: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
  ): Promise<void> {
    return this.subscriptions.removePayment(user.id, id, paymentId);
  }
}
