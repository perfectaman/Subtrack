import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import type { User } from '../generated/prisma/client.js';
import { DashboardDto } from './dashboard.dto.js';
import { DashboardService } from './dashboard.service.js';

@ApiTags('Dashboard')
@ApiCookieAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Indicateurs, échéances et prévisions des abonnements' })
  @ApiOkResponse({ type: DashboardDto })
  get(@CurrentUser() user: User): Promise<DashboardDto> {
    return this.dashboard.get(user.id);
  }
}
