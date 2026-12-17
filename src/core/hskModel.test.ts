// Test del modello HSK 3.0: conversione dei livelli HSK 2.0 in tag hsk2.0-n e scala 1–9.
import { describe, expect, it } from 'vitest';
import { convertHsk2Levels, hsk2Tag } from './hskModel';
import { HSK_LEVELS } from './model';
import type { Lemma } from './model';
import { validateLemmaInput } from './lemmaValidation';

const lemma = (id: string, hskLevel: number | null, extra: Partial<Lemma> = {}): Lemma =>
  ({
    id,
    simplified: '书',
    pinyin: 'shū',
    pinyinNumeric: 'shu1',
    pinyinPlain: 'shu',
    meaningsIt: ['libro'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel,
    notes: '',
    categoryId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    archived: false,
    ...extra,
  }) as Lemma;

describe('modello HSK 3.0', () => {
  it('la scala ha nove livelli', () => {
    expect([...HSK_LEVELS]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('hsk2Tag scrive il tag del livello 2.0', () => {
    expect(hsk2Tag(1)).toBe('hsk2.0-1');
    expect(hsk2Tag(6)).toBe('hsk2.0-6');
  });

  it('un livello 2.0 diventa null con il tag; null resta invariato (stesso oggetto)', () => {
    const l2 = lemma('b', null);
    let n = 0;
    const conv = convertHsk2Levels(
      [lemma('a', 1, { hskLevelSource: 'manual' }), l2, lemma('c', 1)],
      [],
      [],
      () => `t${++n}`,
    );
    expect(conv.lemmas[0].hskLevel).toBeNull();
    expect(conv.lemmas[0].hskLevelSource).toBeUndefined();
    expect(conv.lemmas[1]).toBe(l2);
    expect(conv.newTags).toEqual([{ id: 't1', name: 'hsk2.0-1' }]);
    expect(conv.newLinks).toEqual([
      { lemmaId: 'a', tagId: 't1' },
      { lemmaId: 'c', tagId: 't1' },
    ]);
    expect(conv.changes).toEqual([
      { lemmaId: 'a', from: 1, tag: 'hsk2.0-1' },
      { lemmaId: 'c', from: 1, tag: 'hsk2.0-1' },
    ]);
  });

  it('riusa un tag già esistente e non duplica un collegamento già presente', () => {
    const conv = convertHsk2Levels(
      [lemma('a', 3)],
      [{ id: 'x', name: 'hsk2.0-3' }],
      [{ lemmaId: 'a', tagId: 'x' }],
      () => 'nuovo',
    );
    expect(conv.newTags).toEqual([]);
    expect(conv.newLinks).toEqual([]);
    expect(conv.lemmas[0].hskLevel).toBeNull();
  });

  it('la validazione accetta 1–9 e rifiuta i valori fuori scala', () => {
    const input = {
      simplified: '书',
      pinyin: 'shu1',
      meaningsIt: ['libro'],
      meaningsEn: [],
      partOfSpeech: null,
      notes: '',
      categoryId: null,
      tags: [],
    };
    for (const level of [1, 7, 9]) {
      expect(
        validateLemmaInput({ ...input, hskLevel: level } as never).hskLevel,
      ).toBeUndefined();
    }
    for (const level of [0, 10, 2.5]) {
      expect(validateLemmaInput({ ...input, hskLevel: level } as never).hskLevel).toBe(
        'errors.hskInvalid',
      );
    }
  });
});
