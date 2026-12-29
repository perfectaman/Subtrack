import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { ConfigModule } from './config/config.module.js';
import { DashboardController } from './dashboard/dashboard.controller.js';
import { DashboardService } from './dashboard/dashboard.service.js';
import { ExpensesController } from './expenses/expenses.controller.js';
import { ExpensesService } from './expenses/expenses.service.js';
import { ExportController } from './export/export.controller.js';
import { HealthController } from './health/health.controller.js';
import { IncomesController } from './incomes/incomes.controller.js';
import { IncomesService } from './incomes/incomes.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SubscriptionsController } from './subscriptions/subscriptions.controller.js';
import { SubscriptionsService } from './subscriptions/subscriptions.service.js';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    ThrottlerModule.forRoot({
      throttlers: [{ limit: 300, ttl: 60_000 }],
      errorMessage: 'Trop de requêtes. Réessayez dans une minute.',
    }),
    AuthModule,
  ],
  controllers: [
    HealthController,
    SubscriptionsController,
    IncomesController,
    ExpensesController,
    DashboardController,
    ExportController,
  ],
  // Le limiteur de débit s'applique aussi aux requêtes non authentifiées.
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    SubscriptionsService,
    IncomesService,
    ExpensesService,
    DashboardService,
  ],
})
export class AppModule {}
