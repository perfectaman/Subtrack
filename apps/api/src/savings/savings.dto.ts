import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { IsAmount, IsCalendarDate, IsKnown, IsName, IsOptionalAmount, IsOptionalCalendarDate, IsOptionalText } from '../common/validation.js';
import { SavingsGoalKind } from '../generated/prisma/enums.js';
import { GOAL_STATUSES, type GoalStatus } from './goal-outlook.js';

export class SaveGoalDto {
  @IsName("Le nom de l'objectif est obligatoire.")
  name: string;

  @IsKnown(SavingsGoalKind, 'SavingsGoalKind', "Type d'objectif inconnu.")
  kind: SavingsGoalKind;

  @IsAmount('Montant cible')
  target: string;

  @IsOptionalAmount('Déjà épargné')
  initialAmount?: string | null;

  @IsOptionalCalendarDate('Date limite')
  deadline?: string | null;

  @IsOptionalAmount('Versement par mois')
  monthlyContribution?: string | null;

  @IsOptionalText(2000, 'Notes')
  notes?: string | null;
}

export const MOVEMENT_TYPES = ['DEPOSIT', 'WITHDRAWAL'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export class AddMovementDto {
  @ApiProperty({ enum: MOVEMENT_TYPES })
  @IsIn(MOVEMENT_TYPES, { message: 'Type de mouvement inconnu.' })
  type: MovementType;

  @IsAmount('Montant')
  amount: string;

  @IsCalendarDate('Date')
  movedOn: string;
}

export class GoalDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: SavingsGoalKind, enumName: 'SavingsGoalKind' }) kind: SavingsGoalKind;
  @ApiProperty() target: string;
  @ApiProperty({ description: 'Épargné avant le premier versement enregistré' }) initialAmount: string;
  @ApiProperty({ description: 'Réel' }) saved: string;
  @ApiProperty() remaining: string;
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 100 }) percent: number;
  @ApiProperty({ type: String, format: 'date', nullable: true }) deadline: string | null;
  @ApiProperty({ type: String, nullable: true }) monthlyContribution: string | null;
  @ApiProperty({
    enum: GOAL_STATUSES,
    description: 'LATE : le versement prévu ne suffit pas pour la date limite. OVERDUE : date limite passée. OPEN : sans date limite ou sans versement prévu.',
  })
  status: GoalStatus;
  @ApiProperty({ type: String, nullable: true, description: 'Versement mensuel qui permet de tenir la date limite' })
  requiredMonthly: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Même objectif, par semaine' }) requiredWeekly: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true, description: 'Prévision : fin du mois où l’objectif sera atteint' })
  estimatedOn: string | null;
  @ApiProperty({ description: 'Terminé : plus aucun versement prévu' }) closed: boolean;
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
}

export class MovementDto {
  @ApiProperty() id: string;
  @ApiProperty({ description: 'Négatif pour un retrait' }) amount: string;
  @ApiProperty({ format: 'date' }) movedOn: string;
}

export class GoalDetailsDto extends GoalDto {
  @ApiProperty({ type: [MovementDto], description: 'Du plus récent au plus ancien' }) movements: MovementDto[];
}

export class SavedMonthDto {
  @ApiProperty({ example: '2027-01' }) month: string;
  @ApiProperty() saved: string;
}

export class SavingsOverviewDto {
  @ApiProperty({ type: [GoalDto] }) goals: GoalDto[];
  @ApiProperty({ description: 'Réel, objectifs terminés compris' }) totalSaved: string;
  @ApiProperty({ description: 'Réel : versements moins retraits du mois en cours' }) savedThisMonth: string;
  @ApiProperty({ type: [SavedMonthDto], description: 'Prévision à la fin du mois en cours, puis des 12 suivants' })
  projection: SavedMonthDto[];
}
