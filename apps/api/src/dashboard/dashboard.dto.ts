import { ApiProperty } from '@nestjs/swagger';
import { BudgetCategoryDto } from '../budget/budget.dto.js';
import { CardTotalsDto } from '../cards/cards.dto.js';
import { MoneyDto } from '../common/money.js';
import { SubscriptionCategory } from '../generated/prisma/enums.js';
import { DUE_KINDS, type DueKind } from '../planning/plan.js';
import { SafetySummaryDto } from '../safety/safety.dto.js';
import { SavingsOverviewDto } from '../savings/savings.dto.js';

export class DueItemDto extends MoneyDto {
  @ApiProperty({ enum: DUE_KINDS }) kind: DueKind;
  @ApiProperty({ description: "Identifiant de l'abonnement, de la dépense récurrente, de la source, de l'engagement ou de la carte" }) id: string;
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
  @ApiProperty({ type: [MoneyDto], description: 'Prévision, abonnements et reste des limites de budget compris' })
  spendingExpected: MoneyDto[];
  @ApiProperty({ description: 'Part de `spendingExpected` venant des limites de budget, en CAD' }) reserved: string;
  @ApiProperty({ type: [MoneyDto], description: 'Réel : reçu moins dépensé' }) balance: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Réel et prévisions du mois' }) projectedBalance: MoneyDto[];
}

export class BudgetSummaryDto {
  @ApiProperty({ type: String, nullable: true, description: 'Null si aucun solde n’a été relevé' }) estimatedBalance: string | null;
  @ApiProperty({ type: String, nullable: true }) monthEndBalance: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Null si aucun revenu net récurrent n’est connu' })
  savingsCapacity: string | null;
  @ApiProperty({ description: 'Versements prévus chaque mois vers les objectifs non atteints' }) plannedSavings: string;
  @ApiProperty({ type: [BudgetCategoryDto], description: 'Limites dépassées ou sur le point de l’être' }) alerts: BudgetCategoryDto[];
}

export class DashboardDto {
  @ApiProperty({ format: 'date' }) today: string;
  @ApiProperty({ description: 'Vrai tant que rien n’a été enregistré' }) isEmpty: boolean;
  @ApiProperty({ type: MonthSummaryDto }) month: MonthSummaryDto;
  @ApiProperty({ type: BudgetSummaryDto }) budget: BudgetSummaryDto;
  @ApiProperty({ type: SavingsOverviewDto }) savings: SavingsOverviewDto;
  @ApiProperty({ type: SafetySummaryDto }) safety: SafetySummaryDto;
  @ApiProperty({ type: CardTotalsDto, nullable: true, description: 'Null si aucune carte ouverte' }) cards: CardTotalsDto | null;
  @ApiProperty({ type: SubscriptionSummaryDto }) subscriptions: SubscriptionSummaryDto;
  @ApiProperty({ type: [DueItemDto], description: 'Échéances arrivées, à confirmer' }) toConfirm: DueItemDto[];
  @ApiProperty({ type: [DueItemDto], description: 'Prévision : 30 prochains jours' }) next30Days: DueItemDto[];
  @ApiProperty({ type: [ForecastMonthDto], description: 'Prévision des dépenses, limites de budget comprises, 12 prochains mois complets' })
  forecast: ForecastMonthDto[];
}
