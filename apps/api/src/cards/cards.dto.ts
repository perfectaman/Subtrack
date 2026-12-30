import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import {
  IsAmount,
  IsCalendarDate,
  IsKnown,
  IsLabel,
  IsOptionalAmount,
  IsOptionalText,
  IsSignedAmount,
  mapString,
} from '../common/validation.js';
import { CardPaymentMode } from '../generated/prisma/enums.js';
import { UTILIZATION_LEVELS, type UtilizationLevel } from './card-status.js';

export class SaveCardDto {
  @IsLabel(60, 'Banque')
  bank: string;

  @IsLabel(60, 'Nom de la carte')
  name: string;

  @IsAmount('Limite de crédit')
  limit: string;

  @ApiProperty({ example: '19.99' })
  @mapString((value) => value.replace(/[\s%]/g, '').replace(',', '.'))
  @Matches(/^\d{1,2}(\.\d{1,2})?$/, { message: 'Taux annuel : pourcentage entre 0 et 99,99, par exemple 19,99.' })
  annualRate: string;

  @IsAmount('Paiement minimum')
  minimumPayment: string;

  @IsKnown(CardPaymentMode, 'CardPaymentMode', 'Précisez comment vous payez cette carte.')
  paymentMode: CardPaymentMode;

  @IsOptionalAmount('Paiement mensuel prévu')
  fixedPayment?: string | null;

  @IsCalendarDate('Prochaine échéance')
  nextDueDate: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 31, nullable: true })
  @IsOptional()
  @IsInt({ message: 'Jour du relevé : nombre entre 1 et 31.' })
  @Min(1, { message: 'Jour du relevé : nombre entre 1 et 31.' })
  @Max(31, { message: 'Jour du relevé : nombre entre 1 et 31.' })
  statementDay?: number | null;

  @IsOptionalText(2000, 'Notes')
  notes?: string | null;
}

export class SaveCardBalanceDto {
  @IsSignedAmount('Solde')
  balance: string;

  @IsCalendarDate('Date du solde')
  asOf: string;
}

export class CreateCardDto extends SaveCardDto {
  @IsSignedAmount('Solde')
  balance: string;

  @IsCalendarDate('Date du solde')
  asOf: string;
}

export class CardPaymentInputDto {
  @IsAmount('Montant')
  amount: string;

  @IsCalendarDate('Date du paiement')
  paidOn: string;
}

export class CardDto {
  @ApiProperty() id: string;
  @ApiProperty() bank: string;
  @ApiProperty() name: string;
  @ApiProperty() limit: string;
  @ApiProperty({ description: 'Solde relevé, achats portés à la carte et paiements enregistrés depuis' }) balance: string;
  @ApiProperty({ description: 'Solde relevé par l’utilisateur' }) recordedBalance: string;
  @ApiProperty({ format: 'date' }) asOf: string;
  @ApiProperty({ description: 'Limite moins solde. N’est jamais compté comme une épargne.' }) available: string;
  @ApiProperty({ example: 42.5, description: 'Pourcentage de la limite utilisé' }) utilization: number;
  @ApiProperty({ enum: UTILIZATION_LEVELS }) level: UtilizationLevel;
  @ApiProperty() annualRate: string;
  @ApiProperty({ description: 'Estimation : un mois d’intérêts sur le solde actuel, s’il n’est pas payé en entier' }) monthlyInterest: string;
  @ApiProperty() minimumPayment: string;
  @ApiProperty({ enum: CardPaymentMode, enumName: 'CardPaymentMode' }) paymentMode: CardPaymentMode;
  @ApiProperty({ type: String, nullable: true }) fixedPayment: string | null;
  @ApiProperty({ format: 'date' }) nextDueDate: string;
  @ApiProperty({ type: String, nullable: true, description: 'Paiement prévu à la prochaine échéance. Null s’il n’y a rien à payer.' })
  nextPayment: string | null;
  @ApiProperty({ description: 'L’échéance est arrivée et attend une confirmation' }) isDue: boolean;
  @ApiProperty({ type: Number, nullable: true }) statementDay: number | null;
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
  @ApiProperty() closed: boolean;
}

export class CardPaymentDto {
  @ApiProperty() id: string;
  @ApiProperty() amount: string;
  @ApiProperty({ format: 'date' }) paidOn: string;
}

export class CardChargeDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() amount: string;
  @ApiProperty({ format: 'date' }) date: string;
}

export class CardDetailsDto extends CardDto {
  @ApiProperty({ type: [CardPaymentDto], description: 'Du plus récent au plus ancien' }) payments: CardPaymentDto[];
  @ApiProperty({ type: [CardChargeDto], description: 'Vingt derniers achats portés à la carte' }) charges: CardChargeDto[];
}

export class CardTotalsDto {
  @ApiProperty() limit: string;
  @ApiProperty() balance: string;
  @ApiProperty() available: string;
  @ApiProperty() utilization: number;
  @ApiProperty({ enum: UTILIZATION_LEVELS }) level: UtilizationLevel;
  @ApiProperty({ description: 'Paiements minimums des cartes qui ont un solde' }) minimumPayments: string;
}

export class CardOverviewDto {
  @ApiProperty({ type: [CardDto] }) cards: CardDto[];
  @ApiProperty({ type: CardTotalsDto, description: 'Cartes ouvertes seulement, en CAD' }) totals: CardTotalsDto;
}
