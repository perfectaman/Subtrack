import { Prisma } from '../generated/prisma/client.js';

/** Aucun taux de change n'est appliqué : chaque devise a son propre total. */
export const CURRENCIES = ['CAD', 'USD', 'EUR', 'GBP'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const PRIMARY_CURRENCY: Currency = 'CAD';

export const formatAmount = (amount: Prisma.Decimal): string => amount.toFixed(2);

/** Additionne par devise sans jamais les mélanger, et n'arrondit qu'à la fin. */
export class CurrencyTotals {
  private readonly totals = new Map<string, Prisma.Decimal>();

  add(currency: string, amount: Prisma.Decimal): this {
    this.totals.set(currency, this.get(currency).add(amount));
    return this;
  }

  get(currency: string): Prisma.Decimal {
    return this.totals.get(currency) ?? new Prisma.Decimal(0);
  }

  /** Devise principale d'abord, même à zéro ; les autres seulement si elles sont utilisées. */
  toJSON(): { currency: string; amount: string }[] {
    const others = [...this.totals.keys()].filter((code) => code !== PRIMARY_CURRENCY).sort();
    return [PRIMARY_CURRENCY, ...others].map((currency) => ({
      currency,
      amount: formatAmount(this.get(currency)),
    }));
  }
}
