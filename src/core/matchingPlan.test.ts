// Test dei giri di accoppiamento: circa il 15% dei passaggi, mix di nuove, vecchie e difficili.
import { describe, expect, it } from 'vitest';
import { matchingPool, planMatchingRounds, matchingRounds } from './matchingPlan';
import type { PoolWord } from './matchingPlan';
import type { QueueItem } from './studyQueue';
import type { Lemma, SrsState } from './model';

const items = (n: number): QueueItem[] =>
  Array.from({ length: n }, (_, i) => ({
    lemmaId: `w${i}`,
    competency: 'recognition',
    bucket: 'due',
  }));

const words = (kind: PoolWord['kind'], n: number, prefix: string): PoolWord[] =>
  Array.from({ length: n }, (_, i) => ({ lemmaId: `${prefix}${i}`, kind }));

const pool = (n: number) => ({
  new: words('new', n, 'n'),
  old: words('old', n, 'o'),
  hard: words('hard', n, 'h'),
});

describe('planMatchingRounds', () => {
  it('nessun giro senza parole', () => {
    const base = items(20);
    expect(planMatchingRounds(base, () => ({ new: [], old: [], hard: [] }))).toEqual(
      base,
    );
  });

  it('circa il 15% dei passaggi, alternando riconoscimento e pinyin', () => {
    const out = planMatchingRounds(items(40), () => pool(20));
    const rounds = out.filter((q) => q.matching);
    expect(rounds).toHaveLength(6); // 15% di 40
    expect(rounds[0].matching?.variant).toBe('meaning');
    expect(rounds[1].matching?.variant).toBe('pinyin');
  });

  it('ogni giro mescola nuove, vecchie e difficili', () => {
    const out = planMatchingRounds(items(40), () => pool(10));
    const first = out.find((q) => q.matching)!.matching!.lemmaIds;
    expect(first.some((id) => id.startsWith('n'))).toBe(true);
    expect(first.some((id) => id.startsWith('o'))).toBe(true);
    expect(first.some((id) => id.startsWith('h'))).toBe(true);
  });

  it('mai due giri di fila', () => {
    const out = planMatchingRounds(items(60), () => pool(30));
    const idx = out.map((q, i) => (q.matching ? i : -1)).filter((i) => i >= 0);
    for (let k = 1; k < idx.length; k++) expect(idx[k] - idx[k - 1]).toBeGreaterThan(1);
  });

  it('le parole di un giro non compaiono anche come carte singole della stessa competenza', () => {
    const out = planMatchingRounds(items(20), () => pool(10));
    const ids = out.find((q) => q.matching)!.matching!.lemmaIds;
    const singles = out.filter(
      (q) => !q.matching && ids.includes(q.lemmaId) && q.competency === 'recognition',
    );
    expect(singles).toHaveLength(0);
  });
});

describe('matchingPool', () => {
  const day = 86_400_000;
  const now = Date.parse('2026-12-19T12:00:00Z');
  const lemma = (id: string) => ({ id, archived: false }) as unknown as Lemma;
  const st = (lemmaId: string, daysAgo: number, stability: number, lapses: number) =>
    ({
      lemmaId,
      competency: 'recognition',
      lastReview: new Date(now - daysAgo * day).toISOString(),
      stability,
      lapses,
    }) as unknown as SrsState;

  it('divide le parole in nuove, vecchie e difficili', () => {
    const p = matchingPool(
      [lemma('a'), lemma('b'), lemma('c'), lemma('d')],
      [st('b', 2, 10, 0), st('c', 30, 1, 2)],
      new Set(['a', 'd']),
    );
    expect(p.new.map((w) => w.lemmaId)).toEqual(['a', 'd']);
    expect(p.old.map((w) => w.lemmaId)).toEqual(['c', 'b']);
    expect(p.hard.map((w) => w.lemmaId)).toEqual(['c']);
  });

  it('una parola mai vista entra solo se la sessione la introduce già; una già iniziata altrove entra', () => {
    const writing = { ...st('b', 2, 10, 0), competency: 'writing' } as SrsState;
    const lemmas = [lemma('a'), lemma('b'), lemma('c')];
    const ids = (introducing: string[]) =>
      matchingPool(lemmas, [writing], new Set(introducing)).new.map((w) => w.lemmaId);
    expect(ids([])).toEqual(['b']);
    expect(ids(['c'])).toEqual(['b', 'c']);
  });
});

describe('coda di soli giri', () => {
  const words = (n: number, kind: 'new' | 'old' | 'hard' = 'old') =>
    Array.from({ length: n }, (_, i) => ({ lemmaId: `w${i}`, kind }));
  const pool = (n: number) => () => ({ new: [], old: words(n), hard: [] });

  it('due giri, significato e poi pinyin, anche con poche parole', () => {
    const rounds = matchingRounds(2, pool(4));
    expect(rounds.map((r) => r.matching.variant)).toEqual(['meaning', 'pinyin']);
    expect(rounds.map((r) => r.matching.lemmaIds.length)).toEqual([4, 4]);
  });

  it('nella stessa variante le parole non si ripetono finché ce ne sono altre', () => {
    const [first, , third] = matchingRounds(3, pool(12));
    expect(
      first.matching.lemmaIds.filter((id) => third.matching.lemmaIds.includes(id)),
    ).toEqual([]);
  });

  it('con una parola sola non c’è nessun giro', () => {
    expect(matchingRounds(2, pool(1))).toEqual([]);
  });
});
