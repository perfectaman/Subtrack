import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import type { MonthRange } from '../common/dates.js';
import { MonthPipe } from '../common/month.pipe.js';
import { ConfirmDueDto, SettleDueDto } from '../common/validation.js';
import type { User } from '../generated/prisma/client.js';
import { IncomeOverviewDto, SaveIncomeReceiptDto, SaveIncomeSourceDto } from './incomes.dto.js';
import { IncomesService } from './incomes.service.js';

const Id = () => Param('id', ParseUUIDPipe);

@ApiTags('Revenus')
@ApiCookieAuth()
@Controller('incomes')
export class IncomesController {
  constructor(private readonly incomes: IncomesService) {}

  @Get()
  @ApiOperation({ summary: 'Sources de revenus, sommes reçues dans le mois et estimations' })
  @ApiQuery({ name: 'month', required: false, example: '2027-01' })
  @ApiOkResponse({ type: IncomeOverviewDto })
  overview(@CurrentUser() user: User, @Query('month', MonthPipe) month: MonthRange): Promise<IncomeOverviewDto> {
    return this.incomes.overview(user.id, month);
  }

  @HttpCode(204)
  @Post('sources')
  @ApiOperation({ summary: 'Ajoute une source de revenu récurrente' })
  createSource(@CurrentUser() user: User, @Body() dto: SaveIncomeSourceDto): Promise<void> {
    return this.incomes.createSource(user.id, dto);
  }

  @HttpCode(204)
  @Put('sources/:id')
  @ApiOperation({ summary: 'Remplace une source de revenu' })
  replaceSource(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveIncomeSourceDto): Promise<void> {
    return this.incomes.replaceSource(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete('sources/:id')
  @ApiOperation({ summary: 'Supprime une source en gardant les sommes déjà reçues' })
  removeSource(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.incomes.removeSource(user.id, id);
  }

  @HttpCode(204)
  @Post('sources/:id/confirm-due')
  @ApiOperation({ summary: 'Confirme la somme reçue et passe à la date suivante' })
  confirmDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: ConfirmDueDto): Promise<void> {
    return this.incomes.confirmDue(user.id, id, dto);
  }

  @HttpCode(204)
  @Post('sources/:id/skip-due')
  @ApiOperation({ summary: 'Passe à la date suivante sans rien enregistrer' })
  skipDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: SettleDueDto): Promise<void> {
    return this.incomes.skipDue(user.id, id, dto.dueDate);
  }

  @HttpCode(204)
  @Post('receipts')
  @ApiOperation({ summary: 'Ajoute une somme reçue ponctuelle' })
  createReceipt(@CurrentUser() user: User, @Body() dto: SaveIncomeReceiptDto): Promise<void> {
    return this.incomes.createReceipt(user.id, dto);
  }

  @HttpCode(204)
  @Put('receipts/:id')
  @ApiOperation({ summary: 'Corrige une somme reçue' })
  replaceReceipt(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveIncomeReceiptDto): Promise<void> {
    return this.incomes.replaceReceipt(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete('receipts/:id')
  @ApiOperation({ summary: 'Supprime une somme reçue' })
  removeReceipt(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.incomes.removeReceipt(user.id, id);
  }
}
