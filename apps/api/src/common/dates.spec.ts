import { describe, expect, it } from 'vitest';
import { endOfMonth, todayIn } from './dates.js';

describe('dates', () => {
  it("utilise le fuseau configuré pour déterminer aujourd'hui", () => {
    const lateEvening = new Date('2027-01-01T02:30:00Z');
    expect(todayIn('America/Moncton', lateEvening)).toBe('2026-12-31');
    expect(todayIn('Europe/Paris', lateEvening)).toBe('2027-01-01');
  });

  it('trouve la fin du mois', () => {
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
    expect(endOfMonth('2027-12-01')).toBe('2027-12-31');
  });
});
