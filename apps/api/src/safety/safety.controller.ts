import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import type { User } from '../generated/prisma/client.js';
import {
  AutonomyDto,
  LiquidAssetDto,
  SafetyOverviewDto,
  SaveAssetDto,
  SaveContinuesDto,
  SaveEmergencyFundDto,
  SaveEssentialDto,
  SaveLiquidDto,
  SaveSafetySettingsDto,
  SimulationQueryDto,
} from './safety.dto.js';
import { SafetyService } from './safety.service.js';

const Id = () => Param('id', ParseUUIDPipe);

@ApiTags('Sécurité financière')
@ApiCookieAuth()
@Controller('safety')
export class SafetyController {
  constructor(private readonly safety: SafetyService) {}

  @Get()
  @ApiOperation({ summary: 'Autonomie sans salaire, dépenses essentielles, liquidités et fonds d’urgence, en CAD' })
  @ApiOkResponse({ type: SafetyOverviewDto })
  overview(@CurrentUser() user: User): Promise<SafetyOverviewDto> {
    return this.safety.overview(user.id);
  }

  @Get('simulation')
  @ApiOperation({ summary: 'Autonomie avec d’autres montants. Rien n’est enregistré.' })
  @ApiOkResponse({ type: [AutonomyDto] })
  simulate(@CurrentUser() user: User, @Query() query: SimulationQueryDto): Promise<AutonomyDto[]> {
    return this.safety.simulate(user.id, query);
  }

  @HttpCode(204)
  @Put('settings')
  @ApiOperation({ summary: 'Enregistre la réduction des dépenses variables et les catégories non payées' })
  saveSettings(@CurrentUser() user: User, @Body() dto: SaveSafetySettingsDto): Promise<void> {
    return this.safety.saveSettings(user.id, dto);
  }

  @HttpCode(204)
  @Put('essentials')
  @ApiOperation({ summary: 'Classe une dépense comme essentielle ou facultative' })
  saveEssential(@CurrentUser() user: User, @Body() dto: SaveEssentialDto): Promise<void> {
    return this.safety.saveEssential(user.id, dto);
  }

  @HttpCode(204)
  @Put('incomes/:id')
  @ApiOperation({ summary: 'Indique si un revenu continue sans emploi' })
  saveContinues(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveContinuesDto): Promise<void> {
    return this.safety.saveContinues(user.id, id, dto.continues);
  }

  @HttpCode(204)
  @Put('goals/:id')
  @ApiOperation({ summary: 'Indique si l’épargne d’un objectif est disponible rapidement' })
  saveLiquid(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveLiquidDto): Promise<void> {
    return this.safety.saveLiquid(user.id, id, dto.liquid);
  }

  @HttpCode(204)
  @Put('emergency-fund')
  @ApiOperation({ summary: 'Fixe la cible du fonds d’urgence en mois de dépenses essentielles' })
  saveEmergencyFund(@CurrentUser() user: User, @Body() dto: SaveEmergencyFundDto): Promise<void> {
    return this.safety.saveEmergencyFund(user.id, dto);
  }

  @Post('assets')
  @ApiOperation({ summary: 'Ajoute un autre compte ou de l’argent liquide' })
  @ApiCreatedResponse({ type: LiquidAssetDto })
  createAsset(@CurrentUser() user: User, @Body() dto: SaveAssetDto): Promise<LiquidAssetDto> {
    return this.safety.createAsset(user.id, dto);
  }

  @HttpCode(204)
  @Put('assets/:id')
  @ApiOperation({ summary: 'Remplace un autre compte' })
  replaceAsset(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveAssetDto): Promise<void> {
    return this.safety.replaceAsset(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete('assets/:id')
  @ApiOperation({ summary: 'Supprime un autre compte' })
  removeAsset(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.safety.removeAsset(user.id, id);
  }
}
