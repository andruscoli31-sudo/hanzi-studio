// Test dei 13 riquadri di Statistiche: valori dai numeri già calcolati, «–» dove il dato manca.
import { describe, expect, it } from 'vitest';
import { summaryTiles } from './statsTiles';
import type { StatsSummary } from './stats';
import type { Lemma, SrsState } from './model';

const NOW = new Date('2026-06-15T12:00:00Z');

const summary = {
  lemmas: { total: 4, active: 3, archived: 1 },
  counts: { today: 0, last7: 0, last30: 12 },
  accuracy: { percent: 80, trials: 10 },
  due: { overdue: 2, next7: 0 },
  streak: 5,
  minutes7: 30,
  toRecoverIds: ['a'],
  production: { total: 4, correct: 3, wrong: 1, unverified: 0, contests: 0 },
} as unknown as StatsSummary;

const lemma = (id: string): Lemma => ({ id, archived: false }) as unknown as Lemma;
const state = (lemmaId: string, lapses: number, days: number): SrsState =>
  ({
    lemmaId,
    lapses,
    createdAt: new Date(NOW.getTime() - days * 86400000).toISOString(),
    stability: 3,
  }) as unknown as SrsState;

function value(key: string, tiles: ReturnType<typeof summaryTiles>) {
  return tiles.find((t) => t.key === key)?.value;
}

describe('summaryTiles', () => {
  it('dà 13 riquadri nell’ordine della vecchia app', () => {
    const tiles = summaryTiles(summary, [lemma('a')], [], NOW);
    expect(tiles.map((t) => t.key)).toEqual([
      'total',
      'new',
      'learning',
      'known',
      'overdue',
      'toRecover',
      'srsCorrect',
      'exerciseCorrect',
      'forgotten',
      'learned7',
      'learned30',
      'streak',
      'skipped',
    ]);
  });

  it('calcola percentuali, serie e dimenticate; «–» per ciò che non è ancora calcolato', () => {
    const lemmas = [lemma('a'), lemma('b')];
    const states = [state('a', 2, 3), state('b', 0, 20)];
    const tiles = summaryTiles(summary, lemmas, states, NOW);
    expect(value('total', tiles)).toBe('4');
    expect(value('srsCorrect', tiles)).toBe('80%');
    expect(value('exerciseCorrect', tiles)).toBe('75%');
    expect(value('forgotten', tiles)).toBe('1');
    expect(value('learned7', tiles)).toBe('1');
    expect(value('learned30', tiles)).toBe('2');
    expect(value('streak', tiles)).toBe('5');
    expect(value('skipped', tiles)).toBe('–');
  });

  it('senza risposte le percentuali sono «–»', () => {
    const empty = {
      ...summary,
      accuracy: { percent: null, trials: 0 },
      production: { total: 0, correct: 0, wrong: 0, unverified: 0, contests: 0 },
    } as unknown as StatsSummary;
    const tiles = summaryTiles(empty, [], [], NOW);
    expect(value('srsCorrect', tiles)).toBe('–');
    expect(value('exerciseCorrect', tiles)).toBe('–');
  });
});

import { lemmasForTile } from './statsTiles';

describe('lemmasForTile', () => {
  const NOW2 = new Date('2026-06-15T12:00:00Z');
  const lm = (id: string, archived = false) =>
    ({
      id,
      archived,
      simplified: id,
      meaningsIt: [],
      meaningsEn: [],
      pinyin: '',
      hskLevel: null,
      notes: '',
      categoryId: null,
      partOfSpeech: null,
      createdAt: '',
      updatedAt: '',
      pinyinNumeric: '',
      pinyinPlain: '',
    }) as unknown as Lemma;
  const st = (
    lemmaId: string,
    o: { due?: number; lapses?: number; createdDays?: number },
  ) =>
    ({
      lemmaId,
      competency: 'recognition',
      due: new Date(NOW2.getTime() + (o.due ?? 5) * 86400000).toISOString(),
      lapses: o.lapses ?? 0,
      stability: 3,
      createdAt: new Date(
        NOW2.getTime() - (o.createdDays ?? 20) * 86400000,
      ).toISOString(),
    }) as unknown as SrsState;

  it('la lista di un riquadro ha lo stesso numero del riquadro (e le archiviate restano fuori)', () => {
    const lemmas = [lm('a'), lm('b'), lm('c'), lm('x', true)];
    const states = [
      st('a', { due: -1, lapses: 1, createdDays: 3 }),
      st('b', { createdDays: 20 }),
      st('x', { due: -1, createdDays: 1 }),
    ];
    const input = { lemmas, states, toRecoverIds: ['a'], now: NOW2 };
    expect(lemmasForTile('total', input).map((l) => l.id)).toEqual(['a', 'b', 'c']);
    expect(lemmasForTile('overdue', input).map((l) => l.id)).toEqual(['a']);
    expect(lemmasForTile('toRecover', input).map((l) => l.id)).toEqual(['a']);
    expect(lemmasForTile('forgotten', input).map((l) => l.id)).toEqual(['a']);
    expect(lemmasForTile('learned7', input).map((l) => l.id)).toEqual(['a']);
    expect(lemmasForTile('learned30', input).map((l) => l.id)).toEqual(['a', 'b']);
  });
});
