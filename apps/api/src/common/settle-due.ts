import { BadRequestException, ConflictException } from '@nestjs/common';
import { fromIsoDate, type IsoDate } from './dates.js';
import { nextOccurrence, type DueSchedule } from './recurrence.js';

/**
 * Passe à l'échéance suivante. `update` doit filtrer sur la date `from` : c'est ce qui
 * garantit qu'un double clic ne traite l'échéance qu'une fois.
 */
export async function advanceDue(
  schedule: DueSchedule | null,
  dueDate: IsoDate,
  update: (from: Date, to: Date) => Promise<{ count: number }>,
): Promise<void> {
  const settled = () => new ConflictException('Cette échéance a déjà été traitée. Actualisez la page.');
  if (schedule?.next !== dueDate) throw settled();
  const { count } = await update(fromIsoDate(dueDate), fromIsoDate(nextOccurrence(schedule, dueDate)));
  if (count === 0) throw settled();
}

/** Seul un fait passé ou du jour peut être enregistré comme réel. */
export function assertNotFuture(date: IsoDate, today: IsoDate): void {
  if (date > today) throw new BadRequestException('Un montant réel ne peut pas être daté dans le futur.');
}
