// Test della Home: serie di giorni (anche senza ripasso oggi), obiettivi e anello.
import { describe, expect, it } from 'vitest';
import { streakDays } from './homeProgress';

const at = (y: number, m: number, d: number, h = 12) =>
  new Date(y, m - 1, d, h).toISOString();
const NOW = new Date(2026, 11, 17, 10);

describe('streakDays', () => {
  it('conta i giorni di fila, oggi incluso', () => {
    const ts = [at(2026, 12, 17), at(2026, 12, 16), at(2026, 12, 15), at(2026, 12, 13)];
    expect(streakDays(ts, NOW)).toBe(3);
  });
  it("se oggi non c'è ancora nulla la serie non si rompe: conta da ieri", () => {
    expect(streakDays([at(2026, 12, 16), at(2026, 12, 15)], NOW)).toBe(2);
  });
  it('un giorno saltato azzera la serie; più risposte nello stesso giorno contano una volta', () => {
    expect(
      streakDays([at(2026, 12, 17, 8), at(2026, 12, 17, 20), at(2026, 12, 15)], NOW),
    ).toBe(1);
    expect(streakDays([], NOW)).toBe(0);
  });
  it('ignora le date non valide', () => {
    expect(streakDays(['non una data', at(2026, 12, 17)], NOW)).toBe(1);
  });
});
