import { ApiProperty } from '@nestjs/swagger';
import { MoneyDto } from '../common/money.js';
import { SubscriptionCategory } from '../generated/prisma/enums.js';

export const DUE_KINDS = ['subscription', 'expense', 'income'] as const;
export type DueKind = (typeof DUE_KINDS)[number];

export class DueItemDto extends MoneyDto {
  @ApiProperty({ enum: DUE_KINDS }) kind: DueKind;
  @ApiProperty({ description: "Identifiant de l'abonnement, de la dépense récurrente ou de la source" }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ format: 'date' }) date: string;
  @ApiProperty({ description: 'Seul le montant brut du revenu est connu' }) isGross: boolean;
}

export class CategoryCostDto {
  @ApiProperty({ enum: SubscriptionCategory, enumName: 'SubscriptionCategory' }) category: SubscriptionCategory;
  @ApiProperty({ type: [MoneyDto] }) monthly: MoneyDto[];
}

export class ForecastMonthDto {
  @ApiProperty({ example: '2027-01' }) month: string;
  @ApiProperty({ type: [MoneyDto] }) total: MoneyDto[];
}

export class SubscriptionSummaryDto {
  @ApiProperty() activeCount: number;
  @ApiProperty() upcomingCount: number;
  @ApiProperty() unusedCount: number;
  @ApiProperty({ type: [MoneyDto] }) monthlyCost: MoneyDto[];
  @ApiProperty({ type: [MoneyDto] }) annualCost: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Actifs déclarés inutilisés' }) unusedMonthlyCost: MoneyDto[];
  @ApiProperty({ type: [CategoryCostDto] }) byCategory: CategoryCostDto[];
}

export class MonthSummaryDto {
  @ApiProperty({ type: [MoneyDto], description: 'Réel' }) received: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Prévision nette' }) incomeExpected: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Réel, abonnements compris' }) spent: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Prévision, abonnements compris' }) spendingExpected: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Réel : reçu moins dépensé' }) balance: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Réel et prévisions du mois' }) projectedBalance: MoneyDto[];
}

export class DashboardDto {
  @ApiProperty({ format: 'date' }) today: string;
  @ApiProperty({ description: 'Vrai tant que rien n’a été enregistré' }) isEmpty: boolean;
  @ApiProperty({ type: MonthSummaryDto }) month: MonthSummaryDto;
  @ApiProperty({ type: SubscriptionSummaryDto }) subscriptions: SubscriptionSummaryDto;
  @ApiProperty({ type: [DueItemDto], description: 'Échéances arrivées, à confirmer' }) toConfirm: DueItemDto[];
  @ApiProperty({ type: [DueItemDto], description: 'Prévision : 30 prochains jours' }) next30Days: DueItemDto[];
  @ApiProperty({ type: [ForecastMonthDto], description: 'Prévision des dépenses récurrentes, 12 prochains mois complets' })
  forecast: ForecastMonthDto[];
}
