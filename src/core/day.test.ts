// Test del confine del giorno: mezzanotte del dispositivo, cambio d'ora, date inesistenti.
import { describe, expect, it } from 'vitest';
import { addDays, dayKey, isDayKey, msToMidnight } from './day';

describe('giorno', () => {
  it('cambia a mezzanotte dell’ora locale', () => {
    expect(dayKey(new Date(2026, 6, 9, 23, 59, 59, 999))).toBe('2026-07-09');
    expect(dayKey(new Date(2026, 6, 10))).toBe('2026-07-10');
    expect(msToMidnight(new Date(2026, 6, 9, 23, 59, 59))).toBe(1000);
  });
  it('somma i giorni anche tra mesi, anni e cambi d’ora', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-10-26', -2)).toBe('2026-10-24');
  });
  it('riconosce solo date vere', () => {
    expect(isDayKey('2026-02-28')).toBe(true);
    expect(isDayKey('2026-02-31')).toBe(false);
    expect(isDayKey('domani')).toBe(false);
  });
});
