import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUrl, MaxLength } from 'class-validator';
import {
  IsAmount,
  IsCalendarDate,
  IsKnown,
  IsName,
  IsOptionalCalendarDate,
  IsOptionalCard,
  IsOptionalPaymentLabel,
  IsOptionalPaymentMethod,
  IsOptionalText,
  mapString,
  RecurrenceInputDto,
} from '../common/validation.js';
import {
  IntervalUnit,
  PaymentMethod,
  SubscriptionCategory,
  SubscriptionStatus,
  UsageLevel,
} from '../generated/prisma/enums.js';

export class SaveSubscriptionDto extends RecurrenceInputDto {
  @IsName('Le nom du fournisseur est obligatoire.')
  name: string;

  @IsKnown(SubscriptionCategory, 'SubscriptionCategory', 'Catégorie inconnue.')
  category: SubscriptionCategory;

  @IsAmount('Prix')
  price: string;

  @IsKnown(SubscriptionStatus, 'SubscriptionStatus', 'Statut inconnu.')
  status: SubscriptionStatus;

  @IsKnown(UsageLevel, 'UsageLevel', "Niveau d'utilisation inconnu.")
  usage: UsageLevel;

  @IsOptionalCalendarDate('Prochain prélèvement')
  nextPaymentDate?: string | null;

  @IsOptionalCalendarDate('Date de début')
  startDate?: string | null;

  @IsOptionalCalendarDate('Confirmation du fournisseur')
  cancellationConfirmedOn?: string | null;

  @IsOptionalCalendarDate("Fin de l'accès")
  endDate?: string | null;

  @IsOptionalPaymentMethod()
  paymentMethod?: PaymentMethod | null;

  @IsOptionalPaymentLabel()
  paymentLabel?: string | null;

  @IsOptionalCard()
  cardId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'https://www.netflix.com' })
  @mapString((value) => (value && !/^[a-z][a-z\d+.-]*:/i.test(value) ? `https://${value}` : value || null))
  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: "L'adresse du site n'est pas valide." },
  )
  @MaxLength(500)
  url?: string | null;

  @IsOptionalText(2000, 'Notes')
  notes?: string | null;
}

export class PaymentInputDto {
  @IsAmount('Montant')
  amount: string;

  @IsCalendarDate('Date du paiement')
  paidOn: string;
}

export class PaymentDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: '16.99' }) amount: string;
  @ApiProperty() currency: string;
  @ApiProperty({ format: 'date' }) paidOn: string;
}

export class SubscriptionDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: SubscriptionCategory, enumName: 'SubscriptionCategory' }) category: SubscriptionCategory;
  @ApiProperty({ example: '16.99' }) price: string;
  @ApiProperty() currency: string;
  @ApiProperty({ enum: IntervalUnit, enumName: 'IntervalUnit' }) intervalUnit: IntervalUnit;
  @ApiProperty() intervalCount: number;
  @ApiProperty({ description: 'Équivalent mensuel, dans la devise de l’abonnement' }) monthlyCost: string;
  @ApiProperty({ description: 'Équivalent annuel, dans la devise de l’abonnement' }) annualCost: string;
  @ApiProperty({ enum: SubscriptionStatus, enumName: 'SubscriptionStatus' }) status: SubscriptionStatus;
  @ApiProperty({ enum: UsageLevel, enumName: 'UsageLevel' }) usage: UsageLevel;
  @ApiProperty({ description: "L'échéance est arrivée et attend une confirmation" }) isDue: boolean;
  @ApiProperty({ type: String, format: 'date', nullable: true }) nextPaymentDate: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) startDate: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) cancellationConfirmedOn: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) endDate: string | null;
  @ApiProperty({ enum: PaymentMethod, enumName: 'PaymentMethod', nullable: true }) paymentMethod: PaymentMethod | null;
  @ApiProperty({ type: String, nullable: true }) paymentLabel: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Carte suivie qui paie l’abonnement' }) cardId: string | null;
  @ApiProperty({ type: String, nullable: true }) url: string | null;
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
  @ApiProperty() archived: boolean;
}

export class SubscriptionDetailsDto extends SubscriptionDto {
  @ApiProperty({ type: [PaymentDto] }) payments: PaymentDto[];
}
