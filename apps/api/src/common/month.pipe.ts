import { BadRequestException, Inject, Injectable, type PipeTransform } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { monthOf, todayIn, type MonthRange } from './dates.js';

/** Lit `?month=AAAA-MM`. Sans valeur, renvoie le mois en cours. */
@Injectable()
export class MonthPipe implements PipeTransform<string | undefined, MonthRange> {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  transform(value: string | undefined): MonthRange {
    if (!value) return monthOf(todayIn(this.config.timezone));
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(value)) {
      throw new BadRequestException('Mois : format attendu AAAA-MM.');
    }
    return monthOf(`${value}-01`);
  }
}
