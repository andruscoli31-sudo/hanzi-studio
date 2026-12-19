// Test del completamento dell'archivio: campi mancanti, prompt numerato, lettura, piano che non sovrascrive.
import { describe, expect, it } from 'vitest';
import {
  completionPrompt,
  incompleteLemmas,
  parseCompletion,
  planCompletion,
} from './completion';
import type { Example, Lemma } from './model';

const lemma = (over: Partial<Lemma>): Lemma =>
  ({
    id: 'x',
    simplified: '水',
    pinyin: 'shuǐ',
    meaningsIt: ['acqua'],
    meaningsEn: [],
    hskLevel: 1,
    archived: false,
    ...over,
  }) as unknown as Lemma;

const none = () => [] as Example[];

describe('incompleteLemmas', () => {
  it('elenca le parole con almeno un campo mancante, quelle con più vuoti prima', () => {
    const a = lemma({ id: 'a', simplified: '一', hskLevel: null });
    const b = lemma({ id: 'b', simplified: '丁', pinyin: '', meaningsIt: [] });
    const c = lemma({ id: 'c', simplified: '七' });
    const out = incompleteLemmas([a, b, c], (id) =>
      id === 'c' ? [{ id: 'e' } as Example] : [],
    );
    expect(out.map((x) => x.lemma.id)).toEqual(['b', 'a']);
    expect(out[0].missing).toEqual(['pinyin', 'meaning', 'example']);
  });
});

describe('completionPrompt e parseCompletion', () => {
  it('numera le parole e chiede il formato con i separatori', () => {
    const p = completionPrompt([
      { lemma: lemma({ simplified: '丁' }), missing: ['example'] },
    ]);
    expect(p).toContain('1. 丁 — da completare: frase');
    expect(p).toContain('N | pinyin');
  });

  it('legge le righe valide e segnala le altre senza indovinare', () => {
    const r = parseCompletion(
      '1 | ding | piccolo | 2 | 丁是小。 | dīng shì xiǎo | Il 丁 è piccolo.\nciao\n9 | x\n2 | y | z | 42',
      3,
    );
    expect(r.rows.map((x) => x.n)).toEqual([1]);
    expect(r.issues.map((i) => i.reason)).toEqual(['format', 'number', 'level']);
  });
});

describe('planCompletion', () => {
  it('riempie solo i campi vuoti e non tocca quelli già presenti', () => {
    const l = lemma({
      id: 'a',
      simplified: '丁',
      pinyin: 'dīng',
      meaningsIt: [],
      hskLevel: 2,
    });
    const batch = incompleteLemmas([l], none);
    const { rows } = parseCompletion(
      '1 | ding1 | piccolo | 5 | 丁是小。 | dīng shì xiǎo | Il 丁 è piccolo.',
      1,
    );
    const plan = planCompletion(rows, batch);
    expect(plan[0].set).toEqual({ meaningsIt: ['piccolo'] });
    expect(plan[0].kept).toEqual(expect.arrayContaining(['pinyin', 'livello']));
    expect(plan[0].example?.translationIt).toBe('Il 丁 è piccolo.');
  });

  it('non accetta una frase che non contiene la parola', () => {
    const l = lemma({ id: 'a', simplified: '丁', meaningsIt: [] });
    const batch = incompleteLemmas([l], none);
    const { rows } = parseCompletion('1 | | piccolo | | 你好 | | Ciao.', 1);
    expect(planCompletion(rows, batch)[0].example).toBeNull();
  });
});
