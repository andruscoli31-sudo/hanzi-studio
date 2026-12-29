// Test della salita: soglie proporzionate all'obiettivo, Tang a obiettivo raggiunto, collezione.
import { describe, expect, it } from 'vitest';
import { DYNASTIES, climb, dynastyCollection, dynastyThreshold } from './dynasties';

describe('climb', () => {
  it('parte dagli Shang e arriva ai Tang esattamente all’obiettivo', () => {
    for (const goal of [20, 73, 100, 250]) {
      expect(climb(0, goal).current.id).toBe('shang');
      expect(climb(goal - 1, goal).current.id).not.toBe('tang');
      expect(climb(goal, goal).current.id).toBe('tang');
    }
  });

  it('ha soglie sempre crescenti e i Qing solo oltre il doppio dell’obiettivo', () => {
    const t = DYNASTIES.map((d) => dynastyThreshold(d, 100));
    expect(t).toEqual([...t].sort((a, b) => a - b));
    expect(new Set(t).size).toBe(10);
    expect(t[9]).toBeGreaterThan(200);
  });

  it('dice quanto manca alla prossima, e nulla in cima', () => {
    expect(climb(64, 100)).toMatchObject({ missing: 10, next: { id: 'sui' } });
    expect(climb(900, 100)).toMatchObject({ missing: 0, next: null, fraction: 1 });
  });
});

describe('dynastyCollection', () => {
  it('conta ogni dinastia attraversata e ignora i giorni senza punti', () => {
    const c = dynastyCollection([
      { points: 0, goal: 100 },
      { points: 5, goal: 100 },
      { points: 100, goal: 100 },
    ]);
    expect(c).toMatchObject({ shang: 2, zhou: 1, tang: 1, song: 0 });
  });
});
