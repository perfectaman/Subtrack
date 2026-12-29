import { ApiProperty } from '@nestjs/swagger';
import { MoneyDto } from '../common/money.js';
import { RecurringInputDto } from '../common/recurring.js';
import {
  CurrencyInputDto,
  IsAmount,
  IsCalendarDate,
  IsKnown,
  IsName,
  IsOptionalPaymentLabel,
  IsOptionalPaymentMethod,
  IsOptionalText,
} from '../common/validation.js';
import {
  ExpenseCategory,
  ExpenseNature,
  IntervalUnit,
  PaymentMethod,
  RecurringStatus,
} from '../generated/prisma/enums.js';

/**
 * Les paiements d'abonnements entrent d'eux-mêmes dans les dépenses. Leur catégorie
 * n'existe qu'en lecture, ce qui évite de les saisir deux fois.
 */
export const ReportedExpenseCategory = { ...ExpenseCategory, SUBSCRIPTIONS: 'SUBSCRIPTIONS' } as const;
export type ReportedExpenseCategory = keyof typeof ReportedExpenseCategory;

const NAME_REQUIRED = 'Le nom de la dépense est obligatoire.';

export class SaveRecurringExpenseDto extends RecurringInputDto {
  @IsName(NAME_REQUIRED)
  name: string;

  @IsKnown(ExpenseCategory, 'ExpenseCategory', 'Catégorie inconnue.')
  category: ExpenseCategory;

  @IsKnown(ExpenseNature, 'ExpenseNature', 'Précisez si la dépense est fixe ou variable.')
  nature: ExpenseNature;

  @IsAmount('Montant')
  amount: string;

  @IsOptionalPaymentMethod()
  paymentMethod?: PaymentMethod | null;

  @IsOptionalPaymentLabel()
  paymentLabel?: string | null;

  @IsOptionalText(2000, 'Notes')
  notes?: string | null;
}

export class SaveExpenseDto extends CurrencyInputDto {
  @IsName(NAME_REQUIRED)
  name: string;

  @IsKnown(ExpenseCategory, 'ExpenseCategory', 'Catégorie inconnue.')
  category: ExpenseCategory;

  @IsKnown(ExpenseNature, 'ExpenseNature', 'Précisez si la dépense est fixe ou variable.')
  nature: ExpenseNature;

  @IsAmount('Montant')
  amount: string;

  @IsCalendarDate('Date de la dépense')
  spentOn: string;

  @IsOptionalPaymentMethod()
  paymentMethod?: PaymentMethod | null;

  @IsOptionalPaymentLabel()
  paymentLabel?: string | null;

  @IsOptionalText(2000, 'Notes')
  notes?: string | null;
}

class ExpenseBaseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ExpenseNature, enumName: 'ExpenseNature' }) nature: ExpenseNature;
  @ApiProperty() amount: string;
  @ApiProperty() currency: string;
  @ApiProperty({ enum: PaymentMethod, enumName: 'PaymentMethod', nullable: true }) paymentMethod: PaymentMethod | null;
  @ApiProperty({ type: String, nullable: true }) paymentLabel: string | null;
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
}

export class RecurringExpenseDto extends ExpenseBaseDto {
  @ApiProperty({ enum: ExpenseCategory, enumName: 'ExpenseCategory' }) category: ExpenseCategory;
  @ApiProperty({ enum: IntervalUnit, enumName: 'IntervalUnit' }) intervalUnit: IntervalUnit;
  @ApiProperty() intervalCount: number;
  @ApiProperty({ enum: RecurringStatus, enumName: 'RecurringStatus' }) status: RecurringStatus;
  @ApiProperty({ type: String, format: 'date', nullable: true }) nextDate: string | null;
  @ApiProperty() isDue: boolean;
  @ApiProperty({ description: 'Équivalent mensuel' }) monthlyAmount: string;
}

export class ExpenseDto extends ExpenseBaseDto {
  @ApiProperty({ enum: ReportedExpenseCategory, enumName: 'ReportedExpenseCategory' }) category: ReportedExpenseCategory;
  @ApiProperty({ format: 'date' }) spentOn: string;
  @ApiProperty({ description: 'Fausse pour une dépense ponctuelle' }) recurring: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'Renseigné pour un paiement d’abonnement, en lecture seule ici' })
  subscriptionId: string | null;
}

export class ExpenseCategoryTotalDto {
  @ApiProperty({ enum: ReportedExpenseCategory, enumName: 'ReportedExpenseCategory' }) category: ReportedExpenseCategory;
  @ApiProperty({ type: [MoneyDto] }) total: MoneyDto[];
}

export class ExpenseOverviewDto {
  @ApiProperty({ example: '2027-01' }) month: string;
  @ApiProperty({ type: [RecurringExpenseDto] }) recurring: RecurringExpenseDto[];
  @ApiProperty({ type: [ExpenseDto] }) expenses: ExpenseDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Réel : dépenses du mois, abonnements compris' }) spent: MoneyDto[];
  @ApiProperty({ type: [MoneyDto], description: 'Prévision : échéances non confirmées du mois' }) expected: MoneyDto[];
  @ApiProperty({ type: [MoneyDto] }) spentFixed: MoneyDto[];
  @ApiProperty({ type: [MoneyDto] }) spentVariable: MoneyDto[];
  @ApiProperty({ type: [ExpenseCategoryTotalDto] }) byCategory: ExpenseCategoryTotalDto[];
}
