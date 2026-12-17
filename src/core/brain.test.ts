// Test di Brain: filtri per area, categoria e periodo; conteggi di padronanza; prompt con i dati.
import { describe, expect, it } from 'vitest';
import { buildBrainAnalysis, buildBrainPrompt } from './brain';
import type { Lemma, ReviewRecord, SrsState } from './model';

const now = new Date('2026-12-18T10:00:00Z');
const lemma = (id: string, categoryId: string | null = null) =>
  ({
    id,
    simplified: id,
    pinyin: 'ni3',
    meaningsIt: ['x'],
    categoryId,
    hskLevel: null,
  }) as unknown as Lemma;
const state = (
  lemmaId: string,
  competency: SrsState['competency'],
  stability: number,
): SrsState =>
  ({
    id: `${lemmaId}-${competency}`,
    lemmaId,
    competency,
    stability,
    state: 2,
    due: '2026-12-30T00:00:00Z',
  }) as unknown as SrsState;
const review = (
  lemmaId: string,
  competency: ReviewRecord['competency'],
  rating: 1 | 3,
  daysAgo: number,
): ReviewRecord =>
  ({
    id: `${lemmaId}-${competency}-${daysAgo}`,
    lemmaId,
    competency,
    rating,
    responseMs: 2000,
    answeredAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
  }) as unknown as ReviewRecord;

const data = {
  lemmas: [lemma('a', 'c1'), lemma('b', 'c2'), lemma('c')],
  states: [state('a', 'recognition', 1), state('b', 'recall', 200)],
  reviews: [
    review('a', 'recognition', 1, 1),
    review('a', 'recognition', 3, 2),
    review('b', 'recall', 3, 40),
  ],
};

describe('buildBrainAnalysis', () => {
  it('filtra per categoria e per periodo', () => {
    const r = buildBrainAnalysis(
      data,
      { competencies: ['recognition', 'recall'], windowDays: 7, categoryIds: ['c1'] },
      now,
    );
    expect(r.totals.lemmas).toBe(1);
    expect(r.byCompetency.recognition).toEqual({
      reviews: 2,
      accuracy: 0.5,
      avgSeconds: 2,
    });
    expect(r.byCompetency.recall.reviews).toBe(0);
  });

  it('conta le parole non avviate, in apprendimento e diamante', () => {
    const r = buildBrainAnalysis(
      data,
      { competencies: ['recognition', 'recall'], windowDays: 30, categoryIds: [] },
      now,
    );
    expect(r.totals).toEqual({ lemmas: 3, notStarted: 1, learning: 2, diamonds: 0 });
    expect(r.weakest.map((w) => w.id)).toContain('a');
  });
});

describe('buildBrainPrompt', () => {
  it('contiene le regole, gli interessi e i dati', () => {
    const a = buildBrainAnalysis(
      data,
      { competencies: ['recognition'], windowDays: 7, categoryIds: [] },
      now,
    );
    const p = buildBrainPrompt(a, 'viaggi, cucina');
    expect(p).toContain('hanzi-studio/import@1');
    expect(p).toContain('viaggi, cucina');
    expect(p).toContain('"schema": "hanzi-studio/analysis@1"');
  });
});
