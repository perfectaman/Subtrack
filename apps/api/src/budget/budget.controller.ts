import { Body, Controller, Delete, Get, HttpCode, Param, ParseEnumPipe, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import type { MonthRange } from '../common/dates.js';
import { MonthPipe } from '../common/month.pipe.js';
import type { User } from '../generated/prisma/client.js';
import { ReportedExpenseCategory } from '../generated/prisma/enums.js';
import { BudgetOverviewDto, ForecastDto, SaveBalanceDto, SaveLimitDto } from './budget.dto.js';
import { BudgetService } from './budget.service.js';

const Category = () => Param('category', new ParseEnumPipe(ReportedExpenseCategory));
const ApiCategory = () =>
  ApiParam({ name: 'category', enum: ReportedExpenseCategory, enumName: 'ReportedExpenseCategory' });

@ApiTags('Budget')
@ApiCookieAuth()
@Controller('budget')
export class BudgetController {
  constructor(private readonly budget: BudgetService) {}

  @Get()
  @ApiOperation({ summary: 'Dépenses réelles et prévues du mois, comparées aux limites par catégorie' })
  @ApiQuery({ name: 'month', required: false, example: '2027-01' })
  @ApiOkResponse({ type: BudgetOverviewDto })
  overview(@CurrentUser() user: User, @Query('month', MonthPipe) month: MonthRange): Promise<BudgetOverviewDto> {
    return this.budget.overview(user.id, month);
  }

  @Get('forecast')
  @ApiOperation({ summary: 'Solde estimé, prévision de trésorerie et capacité d’épargne, en CAD' })
  @ApiOkResponse({ type: ForecastDto })
  forecast(@CurrentUser() user: User): Promise<ForecastDto> {
    return this.budget.forecast(user.id);
  }

  @HttpCode(204)
  @Put('limits/:category')
  @ApiOperation({ summary: 'Fixe la limite mensuelle d’une catégorie' })
  @ApiCategory()
  saveLimit(@CurrentUser() user: User, @Category() category: ReportedExpenseCategory, @Body() dto: SaveLimitDto): Promise<void> {
    return this.budget.saveLimit(user.id, category, dto.amount);
  }

  @HttpCode(204)
  @Delete('limits/:category')
  @ApiOperation({ summary: 'Retire la limite d’une catégorie' })
  @ApiCategory()
  removeLimit(@CurrentUser() user: User, @Category() category: ReportedExpenseCategory): Promise<void> {
    return this.budget.removeLimit(user.id, category);
  }

  @HttpCode(204)
  @Put('balance')
  @ApiOperation({ summary: 'Enregistre le solde relevé sur le compte' })
  saveBalance(@CurrentUser() user: User, @Body() dto: SaveBalanceDto): Promise<void> {
    return this.budget.saveBalance(user.id, dto);
  }

  @HttpCode(204)
  @Delete('balance')
  @ApiOperation({ summary: 'Oublie le solde relevé' })
  removeBalance(@CurrentUser() user: User): Promise<void> {
    return this.budget.removeBalance(user.id);
  }
}
