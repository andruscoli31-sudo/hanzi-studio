// Test delle parole confuse: parola riconosciuta nella risposta, coppie contate nei due versi, risposte di prima.
import { describe, expect, it } from 'vitest';
import { confusionPairs, writtenLemmaId } from './confusions';
import type { Lemma } from './model';

const lemma = (id: string, simplified: string, archived = false) =>
  ({ id, simplified, archived }) as Lemma;
const lemmas = [
  lemma('a', '买'),
  lemma('b', '卖'),
  lemma('c', '书'),
  lemma('d', '旧', true),
];

const answer = (over: object) => ({
  lemmaId: 'a',
  answeredAt: '2026-01-01T10:00:00.000Z',
  rating: 1 as const,
  ...over,
});

describe('writtenLemmaId', () => {
  it('riconosce un’altra parola attiva dell’archivio, non quella giusta né il pinyin', () => {
    expect(writtenLemmaId(' 卖。', 'a', lemmas)).toBe('b');
    expect(writtenLemmaId('买', 'a', lemmas)).toBeNull();
    expect(writtenLemmaId('mai4', 'a', lemmas)).toBeNull();
    expect(writtenLemmaId('旧', 'a', lemmas)).toBeNull();
    expect(writtenLemmaId('猫', 'a', lemmas)).toBeNull();
  });
});

describe('confusionPairs', () => {
  it('conta insieme i due versi e mette prima le più frequenti', () => {
    const pairs = confusionPairs(
      [
        answer({ confusedWith: 'b' }),
        answer({
          lemmaId: 'b',
          confusedWith: 'a',
          answeredAt: '2026-01-02T10:00:00.000Z',
        }),
        answer({ confusedWith: 'c' }),
        answer({ confusedWith: 'sparito' }),
        answer({}),
      ],
      lemmas,
    );
    expect(pairs).toEqual([
      { a: 'a', b: 'b', count: 2, lastAt: '2026-01-02T10:00:00.000Z' },
      { a: 'a', b: 'c', count: 1, lastAt: '2026-01-01T10:00:00.000Z' },
    ]);
  });

  it('ricava la confusione dalle risposte scritte prima di questa versione', () => {
    const production = {
      kind: 'fromMeaning',
      answer: '卖',
      verdict: 'wrong',
      reason: 'homophone',
    };
    expect(confusionPairs([answer({ production }) as never], lemmas)).toHaveLength(1);
    expect(
      confusionPairs(
        [answer({ production: { ...production, reason: 'tones' } }) as never],
        lemmas,
      ),
    ).toHaveLength(0);
  });
});
