import { Controller, Get, Header } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/session.js';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@ApiTags('Données personnelles')
@ApiCookieAuth()
@Controller('export')
export class ExportController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Header('Content-Disposition', 'attachment; filename="subtrack-export.json"')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Télécharge toutes les données au format JSON, sans mot de passe ni session' })
  async export(@CurrentUser() { id, displayName, email, createdAt }: User) {
    const subscriptions = await this.prisma.subscription.findMany({
      where: { userId: id },
      omit: { userId: true },
      include: { payments: { omit: { subscriptionId: true }, orderBy: { paidOn: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });
    return {
      format: 'subtrack-export',
      version: 1,
      exportedAt: new Date(),
      user: { displayName, email, createdAt },
      subscriptions,
    };
  }
}
