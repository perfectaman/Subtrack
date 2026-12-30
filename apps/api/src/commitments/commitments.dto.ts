import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { Transform } from 'class-transformer';
import { BudgetCategoryDto, ProjectionDto } from '../budget/budget.dto.js';
import { CurrencyInputDto, IsAmount, IsCalendarDate, IsKnown, IsName, IsOptionalText } from '../common/validation.js';
import { IntervalUnit, ReportedExpenseCategory } from '../generated/prisma/enums.js';

export class SaveCommitmentDto extends CurrencyInputDto {
  @IsName("Le nom de l'engagement est obligatoire.")
  name: string;

  @IsKnown(ReportedExpenseCategory, 'ReportedExpenseCategory', 'Catégorie inconnue.')
  category: ReportedExpenseCategory;

  @IsAmount('Montant')
  amount: string;

  @IsCalendarDate('Date prévue')
  plannedOn: string;

  @ApiPropertyOptional({ enum: IntervalUnit, enumName: 'IntervalUnit', nullable: true, description: 'Absente pour une dépense unique' })
  @IsOptional()
  @IsEnum(IntervalUnit, { message: 'Fréquence inconnue.' })
  intervalUnit?: IntervalUnit | null;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 366, nullable: true })
  @IsOptional()
  @IsInt({ message: "L'intervalle doit être un nombre entier." })
  @Min(1, { message: "L'intervalle doit être d'au moins 1." })
  @Max(366, { message: "L'intervalle ne peut pas dépasser 366." })
  intervalCount?: number | null;

  @IsOptionalText(2000, 'Description')
  description?: string | null;
}

export class CommitmentDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ReportedExpenseCategory, enumName: 'ReportedExpenseCategory' }) category: ReportedExpenseCategory;
  @ApiProperty() amount: string;
  @ApiProperty() currency: string;
  @ApiProperty({ format: 'date' }) plannedOn: string;
  @ApiProperty({ enum: IntervalUnit, enumName: 'IntervalUnit', nullable: true }) intervalUnit: IntervalUnit | null;
  @ApiProperty({ type: Number, nullable: true }) intervalCount: number | null;
  @ApiProperty({ description: 'Compté dans les prévisions. Sinon, simple hypothèse.' }) decided: boolean;
  @ApiProperty({ description: 'La date prévue est arrivée ou passée' }) isDue: boolean;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
}

export const DECISION_RESULTS = ['subscription', 'expense', 'commitment'] as const;

export class DecisionDto {
  @ApiProperty({ enum: DECISION_RESULTS, description: 'Ce que l’engagement est devenu' })
  kind: (typeof DECISION_RESULTS)[number];
  @ApiProperty() id: string;
}

export class SimulationQueryDto {
  @ApiPropertyOptional({ type: String, description: 'Identifiants séparés par des virgules' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value))
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true, message: 'Engagement inconnu.' })
  ids?: string[];
}

export class SimulationDto {
  @ApiProperty({ type: ProjectionDto, description: 'Sans les engagements simulés' }) before: ProjectionDto;
  @ApiProperty({ type: ProjectionDto, description: 'Avec les engagements simulés' }) after: ProjectionDto;
  @ApiProperty({ description: 'Coût des engagements simulés sur la période, en CAD' }) cost: string;
  @ApiProperty({ description: 'Part du coût déjà prévue par vos limites de budget' }) coveredByLimits: string;
  @ApiProperty({ type: [BudgetCategoryDto], description: 'Limites dépassées par la simulation, au pire mois de la période' })
  limitsExceeded: BudgetCategoryDto[];
  @ApiProperty({ description: 'Versements prévus chaque mois vers les objectifs d’épargne' }) plannedSavings: string;
  @ApiProperty({ description: 'Faux si aucun revenu net récurrent n’est connu' }) hasIncome: boolean;
  @ApiProperty({ description: 'Engagements simulés exclus car ils ne sont pas en CAD' }) excludedCount: number;
}
