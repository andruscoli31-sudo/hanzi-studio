// Test delle sfide settimanali e dei traguardi: calibrazione, varietà, stabilità nella settimana, nessuna parola nuova.
import { describe, expect, it } from 'vitest';
import { CHALLENGE_IDS, milestones, weekStart, weeklyChallenges } from './challenges';
import { addDays } from './day';
import type { Competency } from './model';
import type { PointKey, Scored } from './points';

const MONDAY = '2026-06-15';
const ALL: Competency[] = ['recognition', 'recall', 'writing', 'listening', 'production'];
const make = (day: string, key: PointKey, n: number, extra: Partial<Scored> = {}) =>
  Array.from(
    { length: n },
    () => ({ day, key, hard: false, rating: 3, ...extra }) as Scored,
  );
const input = (scored: Scored[], day = MONDAY, competencies = ALL) => ({
  day,
  scored,
  goalDays: [],
  competencies,
});

describe('sfide della settimana', () => {
  it('la settimana comincia il lunedì', () => {
    expect(weekStart('2026-06-21')).toBe(MONDAY);
    expect(weekStart(MONDAY)).toBe(MONDAY);
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
  });

  it('sono tre, uguali per tutta la settimana, diverse da quelle di prima', () => {
    const past = make('2026-06-10', 'writing', 20);
    const ids = (day: string) => weeklyChallenges(input(past, day)).map((c) => c.id);
    expect(ids(MONDAY)).toHaveLength(3);
    expect(ids('2026-06-21')).toEqual(ids(MONDAY));
    expect(ids(addDays(MONDAY, 7)).filter((x) => ids(MONDAY).includes(x))).toEqual([]);
  });

  it('nel tempo girano tutte; l’obiettivo segue la media e i limiti', () => {
    const seen = new Set<string>();
    for (let w = 0; w < 8; w++) {
      const day = addDays(MONDAY, 7 * w);
      const scored = [1, 2, 3, 4].flatMap((k) => [
        ...make(addDays(day, -7 * k), 'writing', 40),
        ...make(addDays(day, -7 * k), 'recall', 900, { hard: true }),
      ]);
      for (const c of weeklyChallenges(input(scored, day))) {
        seen.add(c.id);
        if (c.id === 'writing') expect(c.target).toBe(45);
        if (c.id === 'recall') expect(c.target).toBe(200);
        if (c.id === 'reading') expect(c.target).toBe(1);
      }
    }
    expect([...seen].sort()).toEqual([...CHALLENGE_IDS].sort());
  });

  it('una settimana saltata non abbassa e non alza la media', () => {
    const at = (weeks: number[]) =>
      Array.from({ length: 8 }, (_, w) => addDays(MONDAY, 7 * w)).flatMap((day) =>
        weeklyChallenges(
          input(
            weeks.flatMap((k) => make(addDays(day, -7 * k), 'writing', 40)),
            day,
          ),
        ).filter((c) => c.id === 'writing'),
      )[0].target;
    expect(at([1, 3])).toBe(at([1, 2, 3, 4]));
  });

  it('modalità spente e parole difficili assenti non diventano sfide', () => {
    for (let w = 0; w < 8; w++) {
      const ids = weeklyChallenges(
        input([], addDays(MONDAY, 7 * w), ['recognition']),
      ).map((c) => c.id);
      expect(ids.sort()).toEqual(['goalDays', 'grammar', 'reading']);
    }
  });
});

describe('traguardi', () => {
  it('non si perdono se le parole consolidate calano', () => {
    expect(milestones(90, 120)).toEqual({
      reached: [10, 25, 50, 100],
      next: 200,
      missing: 110,
    });
    expect(milestones(0, 0)).toEqual({ reached: [], next: 10, missing: 10 });
    expect(milestones(20000, 0).next).toBeNull();
  });
});
