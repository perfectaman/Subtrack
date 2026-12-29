import { ApiProperty } from '@nestjs/swagger';
import { ReportedExpenseCategory, UsageLevel } from '../generated/prisma/enums.js';
import { PLANNED_KINDS, type PlannedKind } from '../planning/plan.js';

export class HistoryMonthDto {
  @ApiProperty({ example: '2027-01' }) month: string;
  @ApiProperty() received: string;
  @ApiProperty() spent: string;
}

export class SubscriptionCostDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: UsageLevel, enumName: 'UsageLevel' }) usage: UsageLevel;
  @ApiProperty() monthly: string;
  @ApiProperty() annual: string;
}

export class RisingCategoryDto {
  @ApiProperty({ enum: ReportedExpenseCategory, enumName: 'ReportedExpenseCategory' }) category: ReportedExpenseCategory;
  @ApiProperty({ description: 'Dernier mois complet' }) lastMonth: string;
  @ApiProperty({ description: 'Moyenne des trois mois précédents' }) average: string;
}

export class IrregularBillDto {
  @ApiProperty({ enum: PLANNED_KINDS }) kind: PlannedKind;
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ format: 'date', description: 'Prochaine échéance' }) date: string;
  @ApiProperty({ description: 'Total des échéances sur douze mois' }) total: string;
}

/** Montants en CAD, tirés des données enregistrées. */
export class AnalysisDto {
  @ApiProperty({ type: [HistoryMonthDto], description: 'Réel : six derniers mois, mois en cours compris' })
  history: HistoryMonthDto[];
  @ApiProperty({ type: [SubscriptionCostDto], description: 'Abonnements actifs, du plus cher au moins cher' })
  subscriptions: SubscriptionCostDto[];
  @ApiProperty({ type: [RisingCategoryDto], nullable: true, description: 'Null tant que quatre mois complets ne sont pas enregistrés' })
  rising: RisingCategoryDto[] | null;
  @ApiProperty({ type: [IrregularBillDto], description: 'Échéances des douze prochains mois qui ne reviennent pas chaque mois' })
  irregularBills: IrregularBillDto[];
  @ApiProperty({ description: 'Somme mensuelle qui couvre ces échéances' }) monthlySetAside: string;
}
