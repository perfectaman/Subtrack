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
    const where = { userId: id };
    const omit = { userId: true } as const;
    const [subscriptions, incomeSources, incomeReceipts, recurringExpenses, expenses, budgetLimits, accountBalance, commitments, savingsGoals, creditCards, liquidAssets, safetySettings] = await Promise.all([
      this.prisma.subscription.findMany({
        where,
        omit,
        include: { payments: { omit: { subscriptionId: true }, orderBy: { paidOn: 'asc' } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.incomeSource.findMany({ where, omit, orderBy: { createdAt: 'asc' } }),
      this.prisma.incomeReceipt.findMany({ where, omit, orderBy: { receivedOn: 'asc' } }),
      this.prisma.recurringExpense.findMany({ where, omit, orderBy: { createdAt: 'asc' } }),
      this.prisma.expense.findMany({ where, omit, orderBy: { spentOn: 'asc' } }),
      this.prisma.budgetLimit.findMany({ where, omit, orderBy: { category: 'asc' } }),
      this.prisma.accountBalance.findUnique({ where, omit }),
      this.prisma.commitment.findMany({ where, omit, orderBy: { plannedOn: 'asc' } }),
      this.prisma.savingsGoal.findMany({
        where,
        omit,
        include: { movements: { omit: { goalId: true }, orderBy: { movedOn: 'asc' } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.creditCard.findMany({
        where,
        omit,
        include: { payments: { omit: { cardId: true }, orderBy: { paidOn: 'asc' } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.liquidAsset.findMany({ where, omit, orderBy: { createdAt: 'asc' } }),
      this.prisma.safetySettings.findUnique({ where, omit }),
    ]);
    return {
      format: 'subtrack-export',
      version: 5,
      exportedAt: new Date(),
      user: { displayName, email, createdAt },
      subscriptions,
      incomeSources,
      incomeReceipts,
      recurringExpenses,
      expenses,
      budgetLimits,
      accountBalance,
      commitments,
      savingsGoals,
      creditCards,
      liquidAssets,
      safetySettings,
    };
  }
}
