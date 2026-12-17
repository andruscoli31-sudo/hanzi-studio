// Test dei preferiti: impostazione, conservazione alla modifica, evento e filtro di ricerca.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SEARCH } from '../core/search';
import type { LemmaInput } from '../core/model';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

const input = (over: Partial<LemmaInput> = {}): LemmaInput => ({
  simplified: '好',
  pinyin: 'hao3',
  meaningsIt: ['buono'],
  meaningsEn: ['good'],
  partOfSpeech: 'adjective',
  hskLevel: 1,
  notes: '',
  categoryId: null,
  tags: [],
  ...over,
});

let repo: DexieArchiveRepository;
let dbCount = 0;
beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`test-fav-${++dbCount}`), '0.7.3');
  await repo.init();
});

describe('preferiti', () => {
  it('si imposta, resta alla modifica del lemma e si registra nel log', async () => {
    const l = await repo.createLemma(input());
    await repo.setFavorite(l.id, true);
    let current = await repo.getLemma(l.id);
    expect(current?.lemma.favorite).toBe(true);

    await repo.updateLemma(l.id, input({ notes: 'nuova nota' }));
    current = await repo.getLemma(l.id);
    expect(current?.lemma.favorite).toBe(true);
    expect(current?.lemma.notes).toBe('nuova nota');

    const types = (await repo.listEvents(l.id)).map((e) => e.type);
    expect(types).toContain('update');
  });

  it('si toglie e il filtro «solo preferiti» lo rispetta', async () => {
    const a = await repo.createLemma(input({ simplified: '好' }));
    await repo.createLemma(input({ simplified: '大', pinyin: 'da4' }));
    await repo.setFavorite(a.id, true);
    const onlyFav = await repo.search({ ...DEFAULT_SEARCH, favoriteOnly: true });
    expect(onlyFav.map((i) => i.lemma.simplified)).toEqual(['好']);
    await repo.setFavorite(a.id, false);
    expect(await repo.search({ ...DEFAULT_SEARCH, favoriteOnly: true })).toEqual([]);
  });
});
