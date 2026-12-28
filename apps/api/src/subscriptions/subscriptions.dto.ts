import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CURRENCIES, type Currency } from '../common/money.js';
import {
  IntervalUnit,
  PaymentMethod,
  SubscriptionCategory,
  SubscriptionStatus,
  UsageLevel,
} from '../generated/prisma/enums.js';

const mapString = (map: (value: string) => string | null) =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? map(value.trim()) : value));

const emptyToNull = (value: string) => value || null;

const IsCalendarDate = (label: string) =>
  applyDecorators(
    ApiProperty({ type: String, example: '2027-01-15', format: 'date' }),
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: `${label} : format attendu AAAA-MM-JJ.` }),
    IsISO8601({ strict: true }, { message: `${label} : cette date n'existe pas.` }),
  );

const IsOptionalCalendarDate = (label: string) =>
  applyDecorators(mapString(emptyToNull), IsOptional(), IsCalendarDate(label), ApiPropertyOptional({ type: String, nullable: true }));

/** Montant en texte pour éviter les erreurs d'arrondi. Accepte la virgule décimale. */
const IsAmount = (label: string) =>
  applyDecorators(
    ApiProperty({ example: '16.99' }),
    mapString((value) => value.replace(/\s/g, '').replace(',', '.')),
    Matches(/^\d{1,8}(\.\d{1,2})?$/, {
      message: `${label} : montant positif avec deux décimales au plus, par exemple 16,99.`,
    }),
  );

export class SaveSubscriptionDto {
  @ApiProperty({ maxLength: 120, example: 'Netflix' })
  @mapString((value) => value)
  @IsString()
  @IsNotEmpty({ message: 'Le nom du fournisseur est obligatoire.' })
  @MaxLength(120)
  name: string;

  @ApiProperty({ enum: SubscriptionCategory, enumName: 'SubscriptionCategory' })
  @IsEnum(SubscriptionCategory, { message: 'Catégorie inconnue.' })
  category: SubscriptionCategory;

  @IsAmount('Prix')
  price: string;

  @ApiProperty({ enum: CURRENCIES })
  @IsIn(CURRENCIES, { message: 'Devise non prise en charge.' })
  currency: Currency;

  @ApiProperty({ enum: IntervalUnit, enumName: 'IntervalUnit' })
  @IsEnum(IntervalUnit, { message: 'Fréquence inconnue.' })
  intervalUnit: IntervalUnit;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 366 })
  @IsInt({ message: "L'intervalle doit être un nombre entier." })
  @Min(1, { message: "L'intervalle doit être d'au moins 1." })
  @Max(366, { message: "L'intervalle ne peut pas dépasser 366." })
  intervalCount: number;

  @ApiProperty({ enum: SubscriptionStatus, enumName: 'SubscriptionStatus' })
  @IsEnum(SubscriptionStatus, { message: 'Statut inconnu.' })
  status: SubscriptionStatus;

  @ApiProperty({ enum: UsageLevel, enumName: 'UsageLevel' })
  @IsEnum(UsageLevel, { message: "Niveau d'utilisation inconnu." })
  usage: UsageLevel;

  @IsOptionalCalendarDate('Prochain prélèvement')
  nextPaymentDate?: string | null;

  @IsOptionalCalendarDate('Date de début')
  startDate?: string | null;

  @IsOptionalCalendarDate('Confirmation du fournisseur')
  cancellationConfirmedOn?: string | null;

  @IsOptionalCalendarDate("Fin de l'accès")
  endDate?: string | null;

  @ApiPropertyOptional({ enum: PaymentMethod, enumName: 'PaymentMethod', nullable: true })
  @mapString(emptyToNull)
  @IsOptional()
  @IsEnum(PaymentMethod, { message: 'Moyen de paiement inconnu.' })
  paymentMethod?: PaymentMethod | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 60, example: 'Visa perso' })
  @mapString(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  @Matches(/^(?!.*(?:\d[ -]?){8})/, {
    message: "N'enregistrez jamais un numéro de carte ou de compte. Utilisez un repère comme « Visa perso ».",
  })
  paymentLabel?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'https://www.netflix.com' })
  @mapString((value) => (value && !/^[a-z][a-z\d+.-]*:/i.test(value) ? `https://${value}` : value || null))
  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: "L'adresse du site n'est pas valide." },
  )
  @MaxLength(500)
  url?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @mapString(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'Les notes ne peuvent pas dépasser 2000 caractères.' })
  notes?: string | null;
}

export class PaymentInputDto {
  @IsAmount('Montant')
  amount: string;

  @IsCalendarDate('Date du paiement')
  paidOn: string;
}

export class SettleDueDto {
  /** Échéance affichée à l'utilisateur : empêche de traiter deux fois la même. */
  @IsCalendarDate('Échéance')
  dueDate: string;
}

export class ConfirmDueDto extends PaymentInputDto {
  @IsCalendarDate('Échéance')
  dueDate: string;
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
  @ApiProperty({ type: String, nullable: true }) url: string | null;
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
  @ApiProperty() archived: boolean;
}

export class SubscriptionDetailsDto extends SubscriptionDto {
  @ApiProperty({ type: [PaymentDto] }) payments: PaymentDto[];
}
