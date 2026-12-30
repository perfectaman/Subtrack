import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { IsAmount, IsCalendarDate, IsKnown, IsLabel, IsOptionalAmount, IsSignedAmount } from '../common/validation.js';
import { ExpenseNature, LiquidAssetKind, ReportedExpenseCategory } from '../generated/prisma/enums.js';
import {
  AUTONOMY_STATUSES,
  EMERGENCY_TIERS,
  LINE_KINDS,
  SCENARIOS,
  type AutonomyStatus,
  type LineKind,
  type Scenario,
} from './autonomy.js';

const IsTier = () => IsIn(EMERGENCY_TIERS, { message: 'Choisissez 1, 3, 6, 9 ou 12 mois.' });
const MAX_REDUCTION = 90;
const REDUCTION_MESSAGE = `Réduction : pourcentage entier entre 0 et ${MAX_REDUCTION}.`;

export class SaveSafetySettingsDto {
  @ApiProperty({ type: 'integer', minimum: 0, maximum: MAX_REDUCTION })
  @IsInt({ message: REDUCTION_MESSAGE })
  @Min(0, { message: REDUCTION_MESSAGE })
  @Max(MAX_REDUCTION, { message: REDUCTION_MESSAGE })
  variableReduction: number;

  @ApiProperty({ enum: ReportedExpenseCategory, enumName: 'ReportedExpenseCategory', isArray: true })
  @IsArray()
  @ArrayUnique()
  @IsEnum(ReportedExpenseCategory, { each: true, message: 'Catégorie inconnue.' })
  notApplicable: ReportedExpenseCategory[];
}

const EDITABLE_KINDS = LINE_KINDS.filter((kind) => kind !== 'card');

export class SaveEssentialDto {
  @ApiProperty({ enum: EDITABLE_KINDS })
  @IsIn(EDITABLE_KINDS, { message: 'Type de dépense inconnu.' })
  kind: Exclude<LineKind, 'card'>;

  @ApiProperty({ description: 'Identifiant de la dépense ou de l’abonnement, ou catégorie de la limite' })
  @IsString()
  @MaxLength(36)
  id: string;

  @ApiProperty()
  @IsBoolean()
  essential: boolean;
}

export class SaveContinuesDto {
  @ApiProperty() @IsBoolean() continues: boolean;
}

export class SaveLiquidDto {
  @ApiProperty() @IsBoolean() liquid: boolean;
}

export class SaveAssetDto {
  @IsLabel(60, 'Nom')
  name: string;

  @IsKnown(LiquidAssetKind, 'LiquidAssetKind', 'Type de compte inconnu.')
  kind: LiquidAssetKind;

  @IsAmount('Montant')
  amount: string;

  @IsCalendarDate('Date du montant')
  asOf: string;
}

export class SaveEmergencyFundDto {
  @ApiProperty({ enum: EMERGENCY_TIERS })
  @IsTier()
  months: number;

  @IsOptionalAmount('Versement par mois')
  monthlyContribution?: string | null;
}

export class SimulationQueryDto {
  @IsSignedAmount('Argent en plus ou en moins')
  cash: string;

  @IsSignedAmount('Dépenses en plus ou en moins')
  monthly: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 0, maximum: MAX_REDUCTION })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: REDUCTION_MESSAGE })
  @Min(0, { message: REDUCTION_MESSAGE })
  @Max(MAX_REDUCTION, { message: REDUCTION_MESSAGE })
  reduction?: number;
}

export class AutonomyDto {
  @ApiProperty({ enum: SCENARIOS }) scenario: Scenario;
  @ApiProperty({
    enum: AUTONOMY_STATUSES,
    description: 'COVERED : les revenus maintenus suffisent. UNKNOWN : aucune somme ou aucune dépense enregistrée.',
  })
  status: AutonomyStatus;
  @ApiProperty({ description: 'Dépenses mensuelles du scénario' }) expenses: string;
  @ApiProperty({ description: 'À sortir chaque mois, revenus maintenus déduits' }) need: string;
  @ApiProperty({ description: 'À payer une seule fois, retiré des sommes disponibles' }) obligations: string;
  @ApiProperty({ type: 'integer', nullable: true }) days: number | null;
  @ApiProperty({ type: Number, nullable: true }) months: number | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) depletedOn: string | null;
}

export class ExpenseLineDto {
  @ApiProperty({ enum: LINE_KINDS }) kind: LineKind;
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ReportedExpenseCategory, enumName: 'ReportedExpenseCategory' }) category: ReportedExpenseCategory;
  @ApiProperty({ enum: ExpenseNature, enumName: 'ExpenseNature' }) nature: ExpenseNature;
  @ApiProperty() monthly: string;
  @ApiProperty() essential: boolean;
  @ApiProperty({ type: 'integer', nullable: true, description: 'Jours gagnés au rythme actuel sans cette dépense' })
  daysGained: number | null;
}

export class ObligationDto {
  @ApiProperty() name: string;
  @ApiProperty() amount: string;
  @ApiProperty({ format: 'date' }) date: string;
  @ApiProperty({ description: 'Faux : comptée au rythme actuel seulement' }) essential: boolean;
}

export class LiquidAssetDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: LiquidAssetKind, enumName: 'LiquidAssetKind' }) kind: LiquidAssetKind;
  @ApiProperty() amount: string;
  @ApiProperty({ format: 'date' }) asOf: string;
}

export class LiquidGoalDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() isEmergency: boolean;
  @ApiProperty() amount: string;
  @ApiProperty() liquid: boolean;
}

export class LiquidityDto {
  @ApiProperty({ type: String, nullable: true, description: 'Solde estimé du compte principal. Null si aucun solde relevé.' })
  account: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) accountAsOf: string | null;
  @ApiProperty({ type: [LiquidAssetDto] }) assets: LiquidAssetDto[];
  @ApiProperty({ type: [LiquidGoalDto], description: 'Objectifs d’épargne ouverts' }) goals: LiquidGoalDto[];
  @ApiProperty({ type: String, nullable: true, description: 'Null si aucune somme n’est enregistrée. Le crédit disponible n’y est jamais.' })
  total: string | null;
}

export class ContinuingIncomeDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() monthly: string;
  @ApiProperty() continues: boolean;
}

export class EmergencyTierDto {
  @ApiProperty({ enum: EMERGENCY_TIERS }) months: number;
  @ApiProperty() target: string;
  @ApiProperty() remaining: string;
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 100 }) percent: number;
  @ApiProperty({ type: String, nullable: true, description: 'Pour combler le manque en 12 mois sans dépasser le budget. Null sans revenu connu.' })
  recommendedMonthly: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true, description: 'Au versement prévu, sinon au versement recommandé' })
  estimatedOn: string | null;
}

export class EmergencyFundDto {
  @ApiProperty({ description: 'Somme des objectifs « Fonds d’urgence » ouverts' }) saved: string;
  @ApiProperty({ type: Number, nullable: true, description: 'Mois de dépenses essentielles couverts. Null sans dépense essentielle.' })
  coveredMonths: number | null;
  @ApiProperty({ type: 'integer', description: 'Objectifs « Fonds d’urgence » ouverts' }) goalCount: number;
  @ApiProperty({ type: String, nullable: true, description: 'Cible enregistrée' }) goalTarget: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Versement prévu chaque mois' }) plannedMonthly: string | null;
  @ApiProperty({ enum: EMERGENCY_TIERS, description: 'Palier visé' }) targetMonths: number;
  @ApiProperty({ type: [EmergencyTierDto] }) tiers: EmergencyTierDto[];
}

export class SafetyOverviewDto {
  @ApiProperty({ type: [AutonomyDto], description: 'Estimation, un résultat par scénario' }) scenarios: AutonomyDto[];
  @ApiProperty({ type: [ExpenseLineDto], description: 'De la plus lourde à la plus légère' }) lines: ExpenseLineDto[];
  @ApiProperty({ description: 'Dépenses essentielles par mois, minimums des cartes compris' }) essentialMonthly: string;
  @ApiProperty({ type: [ObligationDto] }) obligations: ObligationDto[];
  @ApiProperty({ type: LiquidityDto }) liquidity: LiquidityDto;
  @ApiProperty({ type: [ContinuingIncomeDto] }) incomes: ContinuingIncomeDto[];
  @ApiProperty({ type: EmergencyFundDto }) emergencyFund: EmergencyFundDto;
  @ApiProperty() variableReduction: number;
  @ApiProperty({ enum: ReportedExpenseCategory, enumName: 'ReportedExpenseCategory', isArray: true }) notApplicable: ReportedExpenseCategory[];
  @ApiProperty({
    enum: ReportedExpenseCategory,
    enumName: 'ReportedExpenseCategory',
    isArray: true,
    description: 'Catégories courantes sans aucun montant : l’autonomie est sans doute surestimée',
  })
  missing: ReportedExpenseCategory[];
  @ApiProperty({ description: 'Soldes de cartes non déduits : seuls les minimums sont comptés' }) cardDebt: string;
  @ApiProperty({ description: 'Des dépenses dans une autre devise sont exclues' }) hasOtherCurrencies: boolean;
}

/** Résumé pour le dashboard. */
export class SafetySummaryDto {
  @ApiProperty({ type: AutonomyDto, description: 'Scénario des dépenses essentielles' }) autonomy: AutonomyDto;
  @ApiProperty({ type: Number, nullable: true }) emergencyMonths: number | null;
  @ApiProperty() emergencyTarget: number;
  @ApiProperty({ description: 'Nombre de catégories courantes sans montant' }) missingCount: number;
}
