// Test della Home: serie di giorni (anche senza ripasso oggi), obiettivi e anello.
import { describe, expect, it } from 'vitest';
import { dailyGoals, readWritingGoal, ringFraction, streakDays } from './homeProgress';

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

describe('obiettivi e anello', () => {
  const progress = {
    learnedToday: 4,
    consolidatedToday: 2,
    reviewsToday: 10,
    writingToday: 0,
  };
  it('ogni obiettivo ha il suo fatto e il suo target', () => {
    const goals = dailyGoals(
      { newTarget: 10, reviewTarget: 20, writingTarget: 10 },
      progress,
    );
    expect(goals.map((g) => [g.key, g.done, g.target])).toEqual([
      ['new', 4, 10],
      ['review', 10, 20],
      ['writing', 0, 10],
    ]);
  });
  it("l'anello è la quota completata, con il fatto limitato al target", () => {
    const goals = dailyGoals(
      { newTarget: 10, reviewTarget: 20, writingTarget: 10 },
      progress,
    );
    expect(ringFraction(goals)).toBeCloseTo(14 / 40);
    expect(ringFraction([{ key: 'new', done: 50, target: 10 }])).toBe(1);
    expect(ringFraction([{ key: 'new', done: 0, target: 0 }])).toBe(0);
  });
  it('il target di scrittura si limita a 0–200 e al predefinito 10', () => {
    expect(readWritingGoal(undefined)).toBe(10);
    expect(readWritingGoal('abc')).toBe(10);
    expect(readWritingGoal(500)).toBe(200);
    expect(readWritingGoal(-3)).toBe(0);
    expect(readWritingGoal(7.6)).toBe(8);
  });
});
