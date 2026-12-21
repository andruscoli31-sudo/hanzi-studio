// Test della conservazione dei backup remoti: gli ultimi N e l'ultimo di ogni giorno recente.
import { describe, expect, it } from 'vitest';
import { backupsToPrune } from './backupRetention';

/** Data locale (senza Z): il giorno si conta sul dispositivo. */
const at = (day: number, hour: number) => ({
  id: `${day}-${hour}`,
  createdAt: new Date(2026, 0, day, hour).toISOString(),
});

describe('backupsToPrune', () => {
  it('una giornata intensa non cancella i giorni precedenti', () => {
    const backups = [
      at(1, 9),
      at(1, 20),
      at(2, 10),
      ...[8, 9, 10, 11, 12].map((h) => at(3, h)),
    ];
    // Restano gli ultimi 3 (tutti del giorno 3) e l'ultimo di ognuno dei 3 giorni.
    expect(backupsToPrune(backups, { keep: 3, keepDays: 3 }).sort()).toEqual([
      '1-9',
      '3-8',
      '3-9',
    ]);
  });

  it('oltre i giorni previsti si toglie; i giorni senza backup non contano', () => {
    const backups = [at(1, 9), at(10, 9), at(20, 9)];
    expect(backupsToPrune(backups, { keep: 1, keepDays: 2 })).toEqual(['1-9']);
  });

  it('con pochi backup non toglie nulla', () => {
    expect(backupsToPrune([at(1, 1), at(1, 2)], { keep: 30, keepDays: 30 })).toEqual([]);
    expect(backupsToPrune([], { keep: 30, keepDays: 30 })).toEqual([]);
  });
});
