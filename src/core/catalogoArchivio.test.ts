// Test delle funzioni pure tra catalogo e archivio: frasi della parola, doppioni, campi vuoti da riempire, testi.
import { describe, expect, it } from 'vitest';
import {
  ArchiveWords,
  catalogLemmaInput,
  catalogTextInput,
  isPhraseOf,
  planCompletion,
} from './catalogoArchivio';
import type { CatalogDialogue, CatalogLemma } from './catalogo';
import type { Lemma } from './model';

const item = (simplified: string, pinyin: string, extra: Partial<CatalogLemma> = {}) =>
  ({
    id: `lem-${pinyin}`,
    level: 1,
    simplified,
    pinyin,
    meaningsIt: ['significato'],
    partOfSpeech: 'verb',
    ...extra,
  }) as CatalogLemma;
const lemma = (simplified: string, pinyin: string, extra: Partial<Lemma> = {}) =>
  ({
    id: simplified + pinyin,
    simplified,
    pinyin,
    meaningsIt: [],
    meaningsEn: [],
    partOfSpeech: null,
    archived: false,
    ...extra,
  }) as unknown as Lemma;

describe('dal catalogo all’archivio', () => {
  it('una frase vale per la parola solo se la contiene con la stessa lettura', () => {
    const p = { zh: '我还没还书。', pinyin: 'Wǒ hái méi huán shū.', words: ['还', '书'] };
    expect(isPhraseOf(p, { simplified: '还', pinyin: 'huán' })).toBe(true);
    expect(isPhraseOf(p, { simplified: '没', pinyin: 'méi' })).toBe(false); // non elencata
    const only = { zh: '我还没去。', pinyin: 'Wǒ hái méi qù.', words: ['还'] };
    expect(isPhraseOf(only, { simplified: '还', pinyin: 'huán' })).toBe(false);
    // I cambi di tono scritti nella frase non contano.
    const yi = { zh: '一个人', pinyin: 'yí ge rén', words: ['一个'] };
    expect(isPhraseOf(yi, { simplified: '一个', pinyin: 'yī gè' })).toBe(true);
  });

  it('trova i doppioni per caratteri e pinyin, anche archiviati, e le bozze senza pinyin', () => {
    const words = new ArchiveWords([
      lemma('朋友', 'péng you', { archived: true }),
      lemma('还', 'hái'),
      lemma('水', ''),
    ]);
    expect(words.find({ simplified: '朋友', pinyin: 'péngyou' })?.archived).toBe(true);
    expect(words.find({ simplified: '还', pinyin: 'huán' })).toBeUndefined();
    expect(words.find({ simplified: '水', pinyin: 'shuǐ' })).toBeDefined();
  });

  it('l’inglese della lista serve solo se la voce non ce l’ha e la lettura è la stessa', () => {
    const entry = { level: 1 as const, zh: '还', py: 'hái', en: 'still', order: 0 };
    expect(catalogLemmaInput(item('还', 'hái'), entry).meaningsEn).toEqual(['still']);
    expect(catalogLemmaInput(item('还', 'huán'), entry).meaningsEn).toEqual([]);
    expect(
      catalogLemmaInput(item('还', 'hái', { meaningsEn: ['yet'] }), entry).meaningsEn,
    ).toEqual(['yet']);
  });

  it('completa solo i campi vuoti e solo quando la lettura è certa', () => {
    const catalog = [item('还', 'hái'), item('还', 'huán'), item('水', 'shuǐ')];
    const plan = planCompletion(
      [
        lemma('还', 'huán', { partOfSpeech: 'noun' }),
        lemma('还', ''), // due letture possibili
        lemma('水', ''),
        lemma('水', 'shuǐ', { meaningsIt: ['acqua'] }),
        lemma('水', 'shuī'),
        lemma('还', 'hái', { archived: true }),
      ],
      catalog,
    );
    expect(plan.map((c) => [c.zh, c.pinyin, c.patch])).toEqual([
      ['还', 'huán', { meaningsIt: ['significato'] }],
      [
        '水',
        'shuǐ',
        { meaningsIt: ['significato'], pinyin: 'shuǐ', partOfSpeech: 'verb' },
      ],
    ]);
  });

  it('un dialogo diventa un testo con una battuta per riga', () => {
    const d = {
      id: 'dia-1',
      title: { zh: '你好', pinyin: 'Nǐ hǎo', it: 'Ciao' },
      turns: [
        { speaker: 'A', zh: '你好！', pinyin: '', it: '' },
        { speaker: 'B', zh: '你好。', pinyin: '', it: '' },
      ],
    } as unknown as CatalogDialogue;
    expect(catalogTextInput(d)).toEqual({
      title: '你好 · Ciao',
      body: 'A：你好！\nB：你好。',
      source: 'Catalogo Hanzi Studio',
    });
  });
});
