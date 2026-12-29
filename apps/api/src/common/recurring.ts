import { BadRequestException } from '@nestjs/common';
import { RecurringStatus, type IntervalUnit } from '../generated/prisma/enums.js';
import { optionalDate, toIsoDate } from './dates.js';
import type { DueSchedule } from './recurrence.js';
import { IsKnown, IsOptionalCalendarDate, RecurrenceInputDto } from './validation.js';


/** Champs communs aux revenus et aux dépenses récurrents. */
export class RecurringInputDto extends RecurrenceInputDto {
  @IsKnown(RecurringStatus, 'RecurringStatus', 'Statut inconnu.')
  status: RecurringStatus;

  @IsOptionalCalendarDate('Prochaine date')
  nextDate?: string | null;
}

interface RecurringRow {
  status: RecurringStatus;
  intervalUnit: IntervalUnit;
  intervalCount: number;
  nextDate: Date | null;
  anchorDate: Date | null;
}

/** Calendrier des échéances, ou null si aucune n'est attendue. */
export function dueScheduleOf(row: RecurringRow): DueSchedule | null {
  if (row.status !== 'ACTIVE' || !row.nextDate) return null;
  return {
    interval: { unit: row.intervalUnit, count: row.intervalCount },
    anchor: toIsoDate(row.anchorDate ?? row.nextDate),
    next: toIsoDate(row.nextDate),
  };
}

export function toRecurringData(dto: RecurringInputDto) {
  if (dto.status === 'ACTIVE' && !dto.nextDate) {
    throw new BadRequestException('Indiquez la prochaine date.');
  }
  return {
    currency: dto.currency,
    intervalUnit: dto.intervalUnit,
    intervalCount: dto.intervalCount,
    status: dto.status,
    nextDate: dto.status === 'ENDED' ? null : optionalDate(dto.nextDate),
  };
}
