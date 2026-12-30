import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import { ConfirmDueDto, SettleDueDto } from '../common/validation.js';
import type { User } from '../generated/prisma/client.js';
import {
  CardDetailsDto,
  CardDto,
  CardOverviewDto,
  CardPaymentInputDto,
  CreateCardDto,
  SaveCardBalanceDto,
  SaveCardDto,
} from './cards.dto.js';
import { CardsService } from './cards.service.js';

const Id = () => Param('id', ParseUUIDPipe);

@ApiTags('Cartes de crédit')
@ApiCookieAuth()
@Controller('cards')
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Get()
  @ApiOperation({ summary: 'Cartes suivies, soldes et utilisation du crédit, en CAD' })
  @ApiOkResponse({ type: CardOverviewDto })
  overview(@CurrentUser() user: User): Promise<CardOverviewDto> {
    return this.cards.overview(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Ajoute une carte' })
  @ApiCreatedResponse({ type: CardDto })
  create(@CurrentUser() user: User, @Body() dto: CreateCardDto): Promise<CardDto> {
    return this.cards.create(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Carte, paiements et derniers achats' })
  @ApiOkResponse({ type: CardDetailsDto })
  details(@CurrentUser() user: User, @Id() id: string): Promise<CardDetailsDto> {
    return this.cards.details(user.id, id);
  }

  @HttpCode(204)
  @Put(':id')
  @ApiOperation({ summary: 'Remplace les informations d’une carte, sauf son solde' })
  replace(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveCardDto): Promise<void> {
    return this.cards.replace(user.id, id, dto);
  }

  @HttpCode(204)
  @Put(':id/balance')
  @ApiOperation({ summary: 'Enregistre le solde relevé sur la carte' })
  saveBalance(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveCardBalanceDto): Promise<void> {
    return this.cards.saveBalance(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete(':id')
  @ApiOperation({ summary: 'Supprime une carte et ses paiements. Les achats restent des dépenses.' })
  remove(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.cards.remove(user.id, id);
  }

  @HttpCode(204)
  @Post(':id/close')
  @ApiOperation({ summary: 'Ferme une carte sans solde, en gardant son historique' })
  close(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.cards.setClosed(user.id, id, true);
  }

  @HttpCode(204)
  @Post(':id/reopen')
  @ApiOperation({ summary: 'Rouvre une carte' })
  reopen(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.cards.setClosed(user.id, id, false);
  }

  @HttpCode(204)
  @Post(':id/confirm-due')
  @ApiOperation({ summary: 'Confirme le paiement de l’échéance et passe à la suivante' })
  confirmDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: ConfirmDueDto): Promise<void> {
    return this.cards.confirmDue(user.id, id, dto);
  }

  @HttpCode(204)
  @Post(':id/skip-due')
  @ApiOperation({ summary: 'Passe à l’échéance suivante sans enregistrer de paiement' })
  skipDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: SettleDueDto): Promise<void> {
    return this.cards.skipDue(user.id, id, dto.dueDate);
  }

  @HttpCode(204)
  @Post(':id/payments')
  @ApiOperation({ summary: 'Ajoute un paiement, sans changer l’échéance' })
  addPayment(@CurrentUser() user: User, @Id() id: string, @Body() dto: CardPaymentInputDto): Promise<void> {
    return this.cards.addPayment(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete(':id/payments/:paymentId')
  @ApiOperation({ summary: 'Retire un paiement saisi par erreur' })
  removePayment(
    @CurrentUser() user: User,
    @Id() id: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
  ): Promise<void> {
    return this.cards.removePayment(user.id, id, paymentId);
  }
}
