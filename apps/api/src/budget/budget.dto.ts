import { ApiProperty } from '@nestjs/swagger';
import { IsAmount, IsCalendarDate, IsSignedAmount } from '../common/validation.js';
import { ReportedExpenseCategory } from '../generated/prisma/enums.js';

export const LIMIT_STATUSES = ['OK', 'AT_RISK', 'OVER'] as const;
export type LimitStatus = (typeof LIMIT_STATUSES)[number];

export class SaveLimitDto {
  @IsAmount('Limite')
  amount: string;
}

export class SaveBalanceDto {
  @IsSignedAmount('Solde')
  amount: string;

  @IsCalendarDate('Date du solde')
  asOf: string;
}

export class BudgetCategoryDto {
  @ApiProperty({ enum: ReportedExpenseCategory, enumName: 'ReportedExpenseCategory' }) category: ReportedExpenseCategory;
  @ApiProperty({ type: String, nullable: true, description: 'Null sans limite' }) limit: string | null;
  @ApiProperty({ description: 'Réel' }) spent: string;
  @ApiProperty({ description: 'Prévision : échéances non confirmées du mois' }) scheduled: string;
  @ApiProperty({ type: String, nullable: true, description: 'Limite moins dépensé et prévu. Négatif en cas de dépassement.' })
  remaining: string | null;
  @ApiProperty({ enum: LIMIT_STATUSES, description: 'OVER : déjà dépassée. AT_RISK : dépassée si les échéances ont lieu.' })
  status: LimitStatus;
}

export class BudgetOverviewDto {
  @ApiProperty({ example: '2027-01' }) month: string;
  @ApiProperty({ type: [BudgetCategoryDto], description: 'En CAD, limites les plus entamées en premier' })
  categories: BudgetCategoryDto[];
  @ApiProperty({ description: "Vrai si des dépenses dans d'autres devises sont exclues" }) hasOtherCurrencies: boolean;
}

export class BalanceDto {
  @ApiProperty({ description: 'Solde relevé' }) recorded: string;
  @ApiProperty({ format: 'date' }) asOf: string;
  @ApiProperty({ description: 'Solde relevé et mouvements réels depuis' }) estimated: string;
}

export class ProjectedMonthDto {
  @ApiProperty({ example: '2027-01' }) month: string;
  @ApiProperty() income: string;
  @ApiProperty() spending: string;
  @ApiProperty({ description: 'Revenus moins dépenses, avant épargne' }) net: string;
  @ApiProperty({ description: 'Paiements de cartes encore prévus. Ils ne sont pas des dépenses.' }) cardPayments: string;
  @ApiProperty({ description: 'Versements encore prévus vers les objectifs d’épargne' }) savings: string;
  @ApiProperty({ type: String, nullable: true }) endBalance: string | null;
}

export class LowestBalanceDto {
  @ApiProperty({ format: 'date' }) date: string;
  @ApiProperty() amount: string;
}

export class ProjectionDto {
  @ApiProperty({ type: [ProjectedMonthDto], description: 'Mois en cours, puis douze mois complets' }) months: ProjectedMonthDto[];
  @ApiProperty({ description: 'Moyenne mensuelle sur les douze mois complets, paiements de cartes déduits' }) savingsCapacity: string;
  @ApiProperty({ type: LowestBalanceDto, nullable: true }) lowest: LowestBalanceDto | null;
}

export class ForecastDto extends ProjectionDto {
  @ApiProperty({ type: BalanceDto, nullable: true }) balance: BalanceDto | null;
  @ApiProperty({ description: 'Versements prévus chaque mois vers les objectifs non atteints' }) plannedSavings: string;
  @ApiProperty({ description: 'Faux si aucun revenu net récurrent n’est connu' }) hasIncome: boolean;
  @ApiProperty({ description: 'Échéances arrivées et non confirmées' }) unconfirmedCount: number;
  @ApiProperty({ description: "Vrai si des montants prévus dans d'autres devises sont exclus" }) hasOtherCurrencies: boolean;
}
