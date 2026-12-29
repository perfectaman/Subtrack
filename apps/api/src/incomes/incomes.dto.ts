import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { MoneyDto } from '../common/money.js';
import { RecurringInputDto } from '../common/recurring.js';
import {
  CurrencyInputDto,
  IsAmount,
  IsCalendarDate,
  IsKnown,
  IsName,
  IsOptionalText,
} from '../common/validation.js';
import { AmountKind, IncomeType, IntervalUnit, RecurringStatus } from '../generated/prisma/enums.js';

export class SaveIncomeSourceDto extends RecurringInputDto {
  @IsName('Le nom du revenu est obligatoire.')
  name: string;

  @IsKnown(IncomeType, 'IncomeType', 'Type de revenu inconnu.')
  type: IncomeType;

  @IsOptionalText(120, 'Source')
  payer?: string | null;

  @IsAmount('Montant')
  amount: string;

  @IsKnown(AmountKind, 'AmountKind', 'Précisez si le montant est net ou brut.')
  amountKind: AmountKind;

  @ApiProperty({ description: 'Horaires variables' })
  @IsBoolean()
  variableAmount: boolean;

  @IsOptionalText(2000, 'Notes')
  notes?: string | null;
}

export class SaveIncomeReceiptDto extends CurrencyInputDto {
  @IsName('Le nom du revenu est obligatoire.')
  name: string;

  @IsKnown(IncomeType, 'IncomeType', 'Type de revenu inconnu.')
  type: IncomeType;

  @IsAmount('Montant reçu')
  amount: string;

  @IsCalendarDate('Date de réception')
  receivedOn: string;

  @IsOptionalText(2000, 'Notes')
  notes?: string | null;
}

export class IncomeEstimateDto {
  @ApiProperty({ example: '1450.00' }) amount: string;
  @ApiProperty({ enum: AmountKind, enumName: 'AmountKind' }) kind: AmountKind;
  @ApiProperty({ description: 'Nombre de sommes reçues utilisées ; 0 si le montant déclaré sert de base' })
  basedOnReceipts: number;
}

export class IncomeSourceDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: IncomeType, enumName: 'IncomeType' }) type: IncomeType;
  @ApiProperty({ type: String, nullable: true }) payer: string | null;
  @ApiProperty() amount: string;
  @ApiProperty({ enum: AmountKind, enumName: 'AmountKind' }) amountKind: AmountKind;
  @ApiProperty() variableAmount: boolean;
  @ApiProperty() currency: string;
  @ApiProperty({ enum: IntervalUnit, enumName: 'IntervalUnit' }) intervalUnit: IntervalUnit;
  @ApiProperty() intervalCount: number;
  @ApiProperty({ enum: RecurringStatus, enumName: 'RecurringStatus' }) status: RecurringStatus;
  @ApiProperty({ type: String, format: 'date', nullable: true }) nextDate: string | null;
  @ApiProperty() isDue: boolean;
  @ApiProperty({ type: IncomeEstimateDto }) estimate: IncomeEstimateDto;
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
}

export class IncomeReceiptDto extends PickType(IncomeSourceDto, ['id', 'name', 'type', 'amount', 'currency', 'notes']) {
  @ApiProperty({ format: 'date' }) receivedOn: string;
  @ApiProperty({ type: String, nullable: true }) sourceId: string | null;
}

export class IncomeOverviewDto {
  @ApiProperty({ example: '2027-01' }) month: string;
  @ApiProperty({ type: [IncomeSourceDto] }) sources: IncomeSourceDto[];
  @ApiProperty({ type: [IncomeReceiptDto] }) receipts: IncomeReceiptDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Réel : sommes reçues dans le mois' }) received: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Prévision nette restant à recevoir dans le mois' }) expected: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Estimation nette des sources actives' }) monthlyNet: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Estimation nette des sources actives' }) annualNet: MoneyDto[];
  @ApiProperty({ description: 'Sources actives exclues des estimations car seul leur montant brut est connu' })
  grossOnlyCount: number;
}
