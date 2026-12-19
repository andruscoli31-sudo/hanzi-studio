// Test della pianificazione elastica dei giri di accoppiamento.
import { describe, expect, it } from 'vitest';
import { planMatchingRounds, staleLemmaIds } from './matchingPlan';
import type { QueueItem } from './studyQueue';
import type { Lemma, SrsState } from './model';

const items = (n: number): QueueItem[] =>
  Array.from({ length: n }, (_, i) => ({
    lemmaId: `w${i}`,
    competency: 'recognition',
    bucket: 'due',
  }));

const stale = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);

describe('planMatchingRounds', () => {
  it('nessun giro senza parole ferme', () => {
    const base = items(12);
    expect(planMatchingRounds(base, [])).toEqual(base);
  });

  it('un giro ogni sei parole ferme, con varianti alternate', () => {
    const out = planMatchingRounds(items(30), stale(12));
    const rounds = out.filter((q) => q.matching);
    expect(rounds).toHaveLength(2);
    expect(rounds[0].matching?.variant).toBe('meaning');
    expect(rounds[1].matching?.variant).toBe('pinyin');
    expect(rounds[0].matching?.lemmaIds).toHaveLength(6);
  });

  it('non supera un terzo della sessione e non mette due giri di fila', () => {
    const out = planMatchingRounds(items(12), stale(60));
    const idx = out.map((q, i) => (q.matching ? i : -1)).filter((i) => i >= 0);
    expect(idx.length).toBeLessThanOrEqual(Math.floor(12 / 3));
    for (let k = 1; k < idx.length; k++) expect(idx[k] - idx[k - 1]).toBeGreaterThan(1);
  });

  it('le parole di un giro non compaiono anche come carte singole della stessa competenza', () => {
    const out = planMatchingRounds(items(20), stale(6));
    const ids = out.find((q) => q.matching)!.matching!.lemmaIds;
    const singles = out.filter(
      (q) => !q.matching && ids.includes(q.lemmaId) && q.competency === 'recognition',
    );
    expect(singles).toHaveLength(0);
  });
});

describe('staleLemmaIds', () => {
  const day = 86_400_000;
  const now = new Date('2026-12-19T12:00:00Z');
  const lemma = (id: string) => ({ id }) as Lemma;
  const state = (lemmaId: string, competency: string, daysAgo: number) =>
    ({
      lemmaId,
      competency,
      lastReview: new Date(now.getTime() - daysAgo * day).toISOString(),
    }) as unknown as SrsState;

  it('conta solo le parole non ripassate da più di 14 giorni in riconoscimento o pinyin', () => {
    const lemmas = [lemma('a'), lemma('b'), lemma('c')];
    const states = [
      state('a', 'recognition', 20),
      state('b', 'pinyin', 3),
      state('c', 'writing', 40),
    ];
    expect(staleLemmaIds(lemmas, states, now)).toEqual(['a']);
  });
});
