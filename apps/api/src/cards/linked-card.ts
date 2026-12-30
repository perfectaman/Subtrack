import { BadRequestException } from '@nestjs/common';
import { PRIMARY_CURRENCY } from '../common/money.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { PaymentMethod } from '../generated/prisma/enums.js';

/** Vérifie la carte choisie pour une dépense. Sans carte de crédit comme moyen de paiement, il n'y en a pas. */
export async function linkedCard(
  prisma: Prisma.TransactionClient,
  userId: string,
  { cardId, paymentMethod, currency }: { cardId?: string | null; paymentMethod?: PaymentMethod | null; currency: string },
): Promise<string | null> {
  if (!cardId || paymentMethod !== 'CREDIT_CARD') return null;
  if (currency !== PRIMARY_CURRENCY) {
    throw new BadRequestException('Une carte suivie n’accepte que des montants en CAD. Saisissez le montant converti de votre relevé.');
  }
  if ((await prisma.creditCard.count({ where: { id: cardId, userId } })) === 0) throw new BadRequestException('Cette carte est introuvable.');
  return cardId;
}
