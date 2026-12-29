import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import type { MonthRange } from '../common/dates.js';
import { MonthPipe } from '../common/month.pipe.js';
import { ConfirmDueDto, SettleDueDto } from '../common/validation.js';
import type { User } from '../generated/prisma/client.js';
import { ExpenseOverviewDto, SaveExpenseDto, SaveRecurringExpenseDto } from './expenses.dto.js';
import { ExpensesService } from './expenses.service.js';

const Id = () => Param('id', ParseUUIDPipe);

@ApiTags('Dépenses')
@ApiCookieAuth()
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @ApiOperation({ summary: 'Dépenses récurrentes, dépenses réelles du mois et totaux, abonnements compris' })
  @ApiQuery({ name: 'month', required: false, example: '2027-01' })
  @ApiOkResponse({ type: ExpenseOverviewDto })
  overview(@CurrentUser() user: User, @Query('month', MonthPipe) month: MonthRange): Promise<ExpenseOverviewDto> {
    return this.expenses.overview(user.id, month);
  }

  @HttpCode(204)
  @Post()
  @ApiOperation({ summary: 'Ajoute une dépense ponctuelle déjà effectuée' })
  create(@CurrentUser() user: User, @Body() dto: SaveExpenseDto): Promise<void> {
    return this.expenses.create(user.id, dto);
  }

  @HttpCode(204)
  @Post('recurring')
  @ApiOperation({ summary: 'Ajoute une dépense récurrente' })
  createRecurring(@CurrentUser() user: User, @Body() dto: SaveRecurringExpenseDto): Promise<void> {
    return this.expenses.createRecurring(user.id, dto);
  }

  @HttpCode(204)
  @Put('recurring/:id')
  @ApiOperation({ summary: 'Remplace une dépense récurrente' })
  replaceRecurring(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveRecurringExpenseDto): Promise<void> {
    return this.expenses.replaceRecurring(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete('recurring/:id')
  @ApiOperation({ summary: 'Supprime une dépense récurrente en gardant les dépenses déjà confirmées' })
  removeRecurring(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.expenses.removeRecurring(user.id, id);
  }

  @HttpCode(204)
  @Post('recurring/:id/confirm-due')
  @ApiOperation({ summary: 'Confirme la dépense réelle et passe à la date suivante' })
  confirmDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: ConfirmDueDto): Promise<void> {
    return this.expenses.confirmDue(user.id, id, dto);
  }

  @HttpCode(204)
  @Post('recurring/:id/skip-due')
  @ApiOperation({ summary: 'Passe à la date suivante sans rien enregistrer' })
  skipDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: SettleDueDto): Promise<void> {
    return this.expenses.skipDue(user.id, id, dto.dueDate);
  }

  @HttpCode(204)
  @Put(':id')
  @ApiOperation({ summary: 'Corrige une dépense' })
  replace(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveExpenseDto): Promise<void> {
    return this.expenses.replace(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete(':id')
  @ApiOperation({ summary: 'Supprime une dépense' })
  remove(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.expenses.remove(user.id, id);
  }
}
