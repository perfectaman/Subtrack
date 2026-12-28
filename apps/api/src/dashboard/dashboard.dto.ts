import { ApiProperty } from '@nestjs/swagger';
import { SubscriptionCategory } from '../generated/prisma/enums.js';

export class MoneyDto {
  @ApiProperty() currency: string;
  @ApiProperty({ example: '42.50' }) amount: string;
}

export class DuePaymentDto extends MoneyDto {
  @ApiProperty() subscriptionId: string;
  @ApiProperty() name: string;
  @ApiProperty({ format: 'date' }) date: string;
}

export class CategoryCostDto {
  @ApiProperty({ enum: SubscriptionCategory, enumName: 'SubscriptionCategory' }) category: SubscriptionCategory;
  @ApiProperty({ type: [MoneyDto] }) monthly: MoneyDto[];
}

export class ForecastMonthDto {
  @ApiProperty({ example: '2027-01' }) month: string;
  @ApiProperty({ type: [MoneyDto] }) total: MoneyDto[];
}

export class DashboardDto {
  @ApiProperty({ format: 'date' }) today: string;
  @ApiProperty() activeCount: number;
  @ApiProperty() upcomingCount: number;
  @ApiProperty() unusedCount: number;
  @ApiProperty({ type: [MoneyDto], description: 'Abonnements actifs' }) monthlyCost: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Abonnements actifs' }) annualCost: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Actifs déclarés inutilisés' }) unusedMonthlyCost: MoneyDto[];
  @ApiProperty({ type: [CategoryCostDto] }) byCategory: CategoryCostDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Réel : paiements confirmés ce mois-ci' }) paidThisMonth: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Prévision : échéances non confirmées du mois' }) expectedThisMonth: MoneyDto[];
  @ApiProperty({ type: [DuePaymentDto], description: 'Échéances arrivées, à confirmer' }) toConfirm: DuePaymentDto[];
  @ApiProperty({ type: [DuePaymentDto], description: 'Prévision : 30 prochains jours' }) next30Days: DuePaymentDto[];
  @ApiProperty({ type: [ForecastMonthDto], description: 'Prévision : 12 prochains mois complets' }) forecast: ForecastMonthDto[];
}
