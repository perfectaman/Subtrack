import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import type { User } from '../generated/prisma/client.js';
import { AnalysisDto } from './analysis.dto.js';
import { AnalysisService } from './analysis.service.js';

@ApiTags('Analyses')
@ApiCookieAuth()
@Controller('analysis')
export class AnalysisController {
  constructor(private readonly analysis: AnalysisService) {}

  @Get()
  @ApiOperation({ summary: 'Historique réel, abonnements les plus chers, hausses et factures irrégulières' })
  @ApiOkResponse({ type: AnalysisDto })
  get(@CurrentUser() user: User): Promise<AnalysisDto> {
    return this.analysis.get(user.id);
  }
}
