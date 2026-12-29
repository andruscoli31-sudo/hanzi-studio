// Test delle parole simili e della loro distanza nella sessione: caratteri, significati, relazioni, gruppi grandi.
import { describe, expect, it } from 'vitest';
import type { Lemma } from './model';
import { buildSimilarity, meaningSenses, mostSimilar } from './similarity';
import { closest, spaceOut } from './spacing';

const lemma = (simplified: string, meaning = simplified): Lemma => ({
  id: simplified,
  simplified,
  pinyin: '',
  pinyinNumeric: '',
  pinyinPlain: '',
  meaningsIt: [meaning],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  createdAt: '',
  updatedAt: '',
  archived: false,
});

describe('parole simili', () => {
  it('per carattere in comune, ma non per suffissi e particelle', () => {
    const s = buildSimilarity(
      ['天气', '天空', '桌子', '椅子', '我们'].map((w) => lemma(w)),
    );
    expect(s.similar('天气', '天空')).toBe(true);
    expect(s.similar('桌子', '椅子')).toBe(false);
    expect(s.similar('天气', '我们')).toBe(false);
  });

  it('un carattere che compare in moltissime parole non conta', () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      lemma(`大${String.fromCodePoint(0x5000 + i)}`),
    );
    const s = buildSimilarity(many);
    expect(s.similar(many[0].id, many[1].id)).toBe(false);
  });

  it('per significato uguale, senza articoli, accenti e parentesi', () => {
    expect(meaningSenses(['(il) maestro, l’insegnante'])).toEqual([
      'maestro',
      'insegnante',
    ]);
    const s = buildSimilarity([
      lemma('帮助', 'aiutare (qualcuno)'),
      lemma('帮忙', 'dare una mano; aiutare'),
      lemma('高兴', 'essere felice'),
      lemma('快乐', 'felice'),
      lemma('教室', 'aula'),
    ]);
    expect(s.similar('高兴', '快乐')).toBe(true);
    expect(s.similar('帮助', '帮忙')).toBe(true);
    expect(s.similar('高兴', '教室')).toBe(false);
  });

  it('per relazione salvata o coppia già confusa, che vengono proposte per prime', () => {
    const words = ['买', '卖', '买单', '书'].map((w) => lemma(w));
    const s = buildSimilarity(words, [['买', '卖']]);
    expect(s.similar('卖', '买')).toBe(true);
    expect(mostSimilar(words[0], words, s).map((l) => l.id)).toEqual(['卖', '买单']);
  });
});

describe('distanza nella sessione', () => {
  const key = (x: string) => [{ key: x[0], distance: 6, weight: 10 }];
  const alike = (a: string, b: string) => a[0] === b[0];

  it('mette almeno 5 carte tra due simili se si può, senza cambiare le carte', () => {
    const items = ['a1', 'a2', 'b1', 'b2', ...'cdefghilmnop'].map((x) => x);
    const out = spaceOut(items, key);
    expect([...out].sort()).toEqual([...items].sort());
    expect(closest(out, alike)).toBeGreaterThanOrEqual(6);
  });

  it('con un gruppo grande usa la distanza massima possibile', () => {
    const items = [...Array.from({ length: 5 }, (_, i) => `a${i}`), ...'bcdefghilmno'];
    // 17 carte, 5 simili: al massimo 4 posizioni tra l'una e l'altra.
    expect(closest(spaceOut(items, key), alike)).toBe(4);
  });

  it('resta com’è se non ci sono simili o se sono tutte simili', () => {
    expect(spaceOut(['a1', 'b1', 'c1'], key)).toEqual(['a1', 'b1', 'c1']);
    expect(spaceOut(['a1', 'a2', 'a3'], key)).toEqual(['a1', 'a2', 'a3']);
  });

  it('una coda di 240 carte si riordina in pochi millisecondi', () => {
    const items = Array.from(
      { length: 240 },
      (_, i) => `${String.fromCodePoint(97 + (i % 26))}${i}`,
    );
    const start = performance.now();
    spaceOut(items, key);
    expect(performance.now() - start).toBeLessThan(200);
  });
});
