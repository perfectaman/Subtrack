import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import type { User } from '../generated/prisma/client.js';
import { AddMovementDto, GoalDetailsDto, GoalDto, SaveGoalDto, SavingsOverviewDto } from './savings.dto.js';
import { SavingsService } from './savings.service.js';

const Id = () => Param('id', ParseUUIDPipe);

@ApiTags('Épargne')
@ApiCookieAuth()
@Controller('savings')
export class SavingsController {
  constructor(private readonly savings: SavingsService) {}

  @Get()
  @ApiOperation({ summary: 'Objectifs, somme épargnée et projection sur 12 mois, en CAD' })
  @ApiOkResponse({ type: SavingsOverviewDto })
  overview(@CurrentUser() user: User): Promise<SavingsOverviewDto> {
    return this.savings.overview(user.id);
  }

  @Post('goals')
  @ApiOperation({ summary: 'Ajoute un objectif' })
  @ApiCreatedResponse({ type: GoalDto })
  create(@CurrentUser() user: User, @Body() dto: SaveGoalDto): Promise<GoalDto> {
    return this.savings.create(user.id, dto);
  }

  @Get('goals/:id')
  @ApiOperation({ summary: 'Objectif et historique de ses versements' })
  @ApiOkResponse({ type: GoalDetailsDto })
  details(@CurrentUser() user: User, @Id() id: string): Promise<GoalDetailsDto> {
    return this.savings.details(user.id, id);
  }

  @HttpCode(204)
  @Put('goals/:id')
  @ApiOperation({ summary: 'Remplace un objectif' })
  replace(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveGoalDto): Promise<void> {
    return this.savings.replace(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete('goals/:id')
  @ApiOperation({ summary: 'Supprime un objectif et ses versements' })
  remove(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.savings.remove(user.id, id);
  }

  @HttpCode(204)
  @Post('goals/:id/close')
  @ApiOperation({ summary: 'Termine un objectif : ses versements prévus quittent les prévisions' })
  close(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.savings.setClosed(user.id, id, true);
  }

  @HttpCode(204)
  @Post('goals/:id/reopen')
  @ApiOperation({ summary: 'Rouvre un objectif terminé' })
  reopen(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.savings.setClosed(user.id, id, false);
  }

  @HttpCode(204)
  @Post('goals/:id/movements')
  @ApiOperation({ summary: 'Enregistre un versement ou un retrait réel' })
  addMovement(@CurrentUser() user: User, @Id() id: string, @Body() dto: AddMovementDto): Promise<void> {
    return this.savings.addMovement(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete('goals/:id/movements/:movementId')
  @ApiOperation({ summary: 'Retire un mouvement saisi par erreur' })
  removeMovement(
    @CurrentUser() user: User,
    @Id() id: string,
    @Param('movementId', ParseUUIDPipe) movementId: string,
  ): Promise<void> {
    return this.savings.removeMovement(user.id, id, movementId);
  }
}
