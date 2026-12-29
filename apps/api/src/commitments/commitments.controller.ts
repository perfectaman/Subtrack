import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import { ConfirmDueDto, SettleDueDto } from '../common/validation.js';
import type { User } from '../generated/prisma/client.js';
import { CommitmentDto, DecisionDto, SaveCommitmentDto, SimulationDto, SimulationQueryDto } from './commitments.dto.js';
import { CommitmentsService } from './commitments.service.js';

const Id = () => Param('id', ParseUUIDPipe);

@ApiTags('Engagements à venir')
@ApiCookieAuth()
@Controller('commitments')
export class CommitmentsController {
  constructor(private readonly commitments: CommitmentsService) {}

  @Get()
  @ApiOperation({ summary: 'Engagements à l’étude et dépenses uniques décidées' })
  @ApiOkResponse({ type: [CommitmentDto] })
  list(@CurrentUser() user: User): Promise<CommitmentDto[]> {
    return this.commitments.list(user.id);
  }

  @Get('simulation')
  @ApiOperation({ summary: 'Compare les prévisions avec et sans des engagements à l’étude' })
  @ApiOkResponse({ type: SimulationDto })
  simulate(@CurrentUser() user: User, @Query() { ids }: SimulationQueryDto): Promise<SimulationDto> {
    return this.commitments.simulate(user.id, ids ?? []);
  }

  @Post()
  @ApiOperation({ summary: 'Ajoute un engagement à l’étude' })
  @ApiCreatedResponse({ type: CommitmentDto })
  create(@CurrentUser() user: User, @Body() dto: SaveCommitmentDto): Promise<CommitmentDto> {
    return this.commitments.create(user.id, dto);
  }

  @HttpCode(204)
  @Put(':id')
  @ApiOperation({ summary: 'Remplace un engagement' })
  replace(@CurrentUser() user: User, @Id() id: string, @Body() dto: SaveCommitmentDto): Promise<void> {
    return this.commitments.replace(user.id, id, dto);
  }

  @HttpCode(204)
  @Delete(':id')
  @ApiOperation({ summary: 'Supprime un engagement' })
  remove(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.commitments.remove(user.id, id);
  }

  @HttpCode(200)
  @Post(':id/decide')
  @ApiOperation({ summary: 'Compte l’engagement dans les prévisions. Récurrent, il devient un abonnement ou une dépense récurrente.' })
  @ApiOkResponse({ type: DecisionDto })
  decide(@CurrentUser() user: User, @Id() id: string): Promise<DecisionDto> {
    return this.commitments.decide(user.id, id);
  }

  @HttpCode(204)
  @Post(':id/reconsider')
  @ApiOperation({ summary: 'Remet une dépense unique à l’étude' })
  reconsider(@CurrentUser() user: User, @Id() id: string): Promise<void> {
    return this.commitments.reconsider(user.id, id);
  }

  @HttpCode(204)
  @Post(':id/confirm-due')
  @ApiOperation({ summary: 'Enregistre la dépense réelle et retire l’engagement' })
  confirmDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: ConfirmDueDto): Promise<void> {
    return this.commitments.confirmDue(user.id, id, dto);
  }

  @HttpCode(204)
  @Post(':id/skip-due')
  @ApiOperation({ summary: 'Retire l’engagement : la dépense n’a pas eu lieu' })
  skipDue(@CurrentUser() user: User, @Id() id: string, @Body() dto: SettleDueDto): Promise<void> {
    return this.commitments.skipDue(user.id, id, dto.dueDate);
  }
}
