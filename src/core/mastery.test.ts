// Test della padronanza: non avviata, gradazione rosso→verde, diamante.
import { describe, expect, it } from 'vitest';
import { COMPETENCIES } from './model';
import { DIAMOND_DAYS, learningColor, masteryOf, MASTERY_TARGET_DAYS } from './mastery';

const st = (
  competency: (typeof COMPETENCIES)[number],
  stability: number,
  state: 0 | 1 | 2 | 3 = 2,
) => ({ competency, stability, state });

describe('masteryOf', () => {
  it('nessuno stato: non avviata', () => {
    expect(masteryOf([])).toEqual({ kind: 'none' });
  });

  it('poche competenze: in apprendimento, con rapporto proporzionale', () => {
    const m = masteryOf([st('recognition', MASTERY_TARGET_DAYS)]);
    expect(m).toEqual({ kind: 'learning', ratio: 1 / COMPETENCIES.length });
  });

  it('diamante solo con tutte le competenze in ripasso e stabilità alta', () => {
    const all = COMPETENCIES.map((c) => st(c, DIAMOND_DAYS));
    expect(masteryOf(all)).toEqual({ kind: 'diamond' });
    const oneLow = all.map((s, i) => (i === 0 ? st(s.competency, DIAMOND_DAYS - 1) : s));
    expect(masteryOf(oneLow).kind).toBe('learning');
    const oneMissing = all.slice(1);
    expect(masteryOf(oneMissing).kind).toBe('learning');
  });
});

describe('learningColor', () => {
  it('va dal rosso scuro al verde alloro', () => {
    expect(learningColor(0)).toBe('rgb(122, 36, 36)');
    expect(learningColor(1)).toBe('rgb(212, 175, 55)');
    expect(learningColor(7)).toBe('rgb(212, 175, 55)');
  });
});
