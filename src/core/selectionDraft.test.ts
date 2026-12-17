// Test della selezione di testo: estrazione della parola cinese e riconoscimento di quelle già presenti.
import { describe, expect, it } from 'vitest';
import { findExisting, selectionCandidate } from './selectionDraft';
import type { Lemma } from './model';

describe('selectionCandidate', () => {
  it('prende una parola cinese ignorando pinyin, spazi e punteggiatura', () => {
    expect(selectionCandidate(' 我们 ')).toEqual({ kind: 'word', zh: '我们' });
    expect(selectionCandidate('wǒmen 我们。')).toEqual({ kind: 'word', zh: '我们' });
  });

  it('senza caratteri cinesi non propone nulla', () => {
    expect(selectionCandidate('hello')).toEqual({ kind: 'none' });
    expect(selectionCandidate('   ')).toEqual({ kind: 'none' });
  });

  it('più gruppi o una frase lunga vanno ridotti a una parola', () => {
    expect(selectionCandidate('我 很 好')).toMatchObject({ kind: 'tooLong' });
    expect(selectionCandidate('我们今天去了很远的地方')).toMatchObject({
      kind: 'tooLong',
    });
  });
});

describe('findExisting', () => {
  const lemma = (id: string, simplified: string, archived = false) =>
    ({ id, simplified, archived }) as Lemma;

  it('trova solo parole attive con gli stessi caratteri', () => {
    const lemmas = [lemma('a', '我们', true), lemma('b', '我们'), lemma('c', '你')];
    expect(findExisting('我们', lemmas)?.id).toBe('b');
    expect(findExisting('他', lemmas)).toBeUndefined();
  });
});
