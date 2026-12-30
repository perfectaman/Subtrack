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
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IntervalUnit, PaymentMethod } from '../generated/prisma/enums.js';
import { CURRENCIES, type Currency } from './money.js';

export const mapString = (map: (value: string) => string | null) =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? map(value.trim()) : value));

export const emptyToNull = (value: string) => value || null;

export const IsCalendarDate = (label: string) =>
  applyDecorators(
    ApiProperty({ type: String, example: '2027-01-15', format: 'date' }),
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: `${label} : format attendu AAAA-MM-JJ.` }),
    IsISO8601({ strict: true }, { message: `${label} : cette date n'existe pas.` }),
  );

export const IsOptionalCalendarDate = (label: string) =>
  applyDecorators(mapString(emptyToNull), IsOptional(), IsCalendarDate(label), ApiPropertyOptional({ type: String, nullable: true }));

/** Montant en texte pour éviter les erreurs d'arrondi. Accepte la virgule décimale. */
export const IsAmount = (label: string) =>
  applyDecorators(
    ApiProperty({ example: '16.99' }),
    mapString((value) => value.replace(/\s/g, '').replace(',', '.')),
    Matches(/^\d{1,8}(\.\d{1,2})?$/, {
      message: `${label} : montant positif avec deux décimales au plus, par exemple 16,99.`,
    }),
  );

export const IsOptionalAmount = (label: string) =>
  applyDecorators(mapString(emptyToNull), IsOptional(), IsAmount(label), ApiPropertyOptional({ type: String, nullable: true }));

/** Comme `IsAmount`, mais accepte un solde négatif. */
export const IsSignedAmount = (label: string) =>
  applyDecorators(
    ApiProperty({ example: '-120.00' }),
    mapString((value) => value.replace(/\s/g, '').replace(',', '.').replace(/^[−–]/, '-')),
    Matches(/^-?\d{1,8}(\.\d{1,2})?$/, {
      message: `${label} : montant avec deux décimales au plus, par exemple 1250,75 ou -40.`,
    }),
  );

export const IsName = (message: string) =>
  applyDecorators(
    ApiProperty({ maxLength: 120 }),
    mapString((value) => value),
    IsString(),
    IsNotEmpty({ message }),
    MaxLength(120, { message: 'Le nom ne peut pas dépasser 120 caractères.' }),
  );

export const IsOptionalText = (maxLength: number, label: string) =>
  applyDecorators(
    ApiPropertyOptional({ type: String, nullable: true, maxLength }),
    mapString(emptyToNull),
    IsOptional(),
    IsString(),
    MaxLength(maxLength, { message: `${label} : ${maxLength} caractères au plus.` }),
  );

/** Refuse tout ce qui ressemble à un numéro de carte ou de compte. */
const NoCardNumber = () =>
  Matches(/^(?!.*(?:\d[ -]?){8})/, {
    message: "N'enregistrez jamais un numéro de carte ou de compte. Utilisez un repère comme « Visa perso ».",
  });

export const IsLabel = (maxLength: number, label: string) =>
  applyDecorators(
    ApiProperty({ maxLength }),
    mapString((value) => value),
    IsString(),
    IsNotEmpty({ message: `${label} : ce champ est obligatoire.` }),
    MaxLength(maxLength, { message: `${label} : ${maxLength} caractères au plus.` }),
    NoCardNumber(),
  );

/** Carte de crédit suivie. Sans effet si le moyen de paiement n'est pas une carte de crédit. */
export const IsOptionalCard = () =>
  applyDecorators(
    ApiPropertyOptional({ type: String, format: 'uuid', nullable: true }),
    mapString(emptyToNull),
    IsOptional(),
    IsUUID(undefined, { message: 'Carte inconnue.' }),
  );

export const IsKnown = (values: Record<string, string>, enumName: string, message: string) =>
  applyDecorators(ApiProperty({ enum: values, enumName }), IsEnum(values, { message }));

export class CurrencyInputDto {
  @ApiProperty({ enum: CURRENCIES })
  @IsIn(CURRENCIES, { message: 'Devise non prise en charge.' })
  currency: Currency;
}

/** Une échéance tous les `intervalCount` `intervalUnit`. */
export class RecurrenceInputDto extends CurrencyInputDto {
  @IsKnown(IntervalUnit, 'IntervalUnit', 'Fréquence inconnue.')
  intervalUnit: IntervalUnit;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 366 })
  @IsInt({ message: "L'intervalle doit être un nombre entier." })
  @Min(1, { message: "L'intervalle doit être d'au moins 1." })
  @Max(366, { message: "L'intervalle ne peut pas dépasser 366." })
  intervalCount: number;
}

export const IsOptionalPaymentMethod = () =>
  applyDecorators(
    ApiPropertyOptional({ enum: PaymentMethod, enumName: 'PaymentMethod', nullable: true }),
    mapString(emptyToNull),
    IsOptional(),
    IsEnum(PaymentMethod, { message: 'Moyen de paiement inconnu.' }),
  );

export const IsOptionalPaymentLabel = () =>
  applyDecorators(IsOptionalText(60, 'Repère'), NoCardNumber());

export class SettleDueDto {
  /** Échéance affichée à l'utilisateur : empêche de traiter deux fois la même. */
  @IsCalendarDate('Échéance')
  dueDate: string;
}

/** Montant réel et date réelle d'une échéance confirmée. */
export class ConfirmDueDto extends SettleDueDto {
  @IsAmount('Montant')
  amount: string;

  @IsCalendarDate('Date')
  settledOn: string;
}
