// Test dei testi del lettore nel repository (fase 7a): creazione, modifica con evento, archiviazione, proposta.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

let repo: DexieArchiveRepository;
let n = 0;

beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`test-texts-${++n}`), '0.7.1');
  await repo.init();
});

const lemma = (simplified: string) =>
  repo.createLemma({
    simplified,
    pinyin: 'shu1',
    meaningsIt: ['x'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    tags: [],
  });

describe('testi del lettore', () => {
  it('creazione, modifica e archiviazione scrivono eventi; il testo archiviato sparisce dall’elenco', async () => {
    const text = await repo.createText({
      title: ' Uno ',
      body: '我有书。',
      source: 'mio',
    });
    expect(text.title).toBe('Uno');
    await repo.updateText(text.id, { customWords: ['有书'] });
    expect((await repo.getText(text.id))?.customWords).toEqual(['有书']);
    await repo.archiveText(text.id);
    expect(await repo.listTexts()).toEqual([]);
    // La cronologia è dalla più recente.
    expect((await repo.listEvents(text.id)).map((e) => e.type)).toEqual([
      'archive',
      'update',
      'create',
    ]);
  });

  it('il testo proposto riusa i lemmi ripassati; senza testi, le frasi d’esempio', async () => {
    const shu = await lemma('书');
    await repo.recordReview({
      lemmaId: shu.id,
      competency: 'recognition',
      rating: 3,
      responseMs: 1,
      sessionId: null,
    });
    await repo.addExample({
      lemmaIds: [shu.id],
      chinese: '我有书',
      pinyin: '',
      translationIt: '',
    });
    expect(await repo.readingSuggestion([shu.id])).toEqual({
      kind: 'examples',
      lemmaIds: [shu.id],
    });
    const text = await repo.createText({ title: 'T', body: '书。', source: 'mio' });
    expect(await repo.readingSuggestion([shu.id])).toEqual({
      kind: 'text',
      textId: text.id,
      reused: 1,
    });
    expect(await repo.readingSuggestion([])).toBe(null);
  });
});
