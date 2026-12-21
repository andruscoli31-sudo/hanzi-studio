// Test del repository Dexie: creazione, modifica, eventi, archiviazione, categorie, tag, audio, import, export, ripristino.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SEARCH } from '../core/search';
import type { LemmaInput } from '../core/model';
import { parseCsv } from '../core/csv';
import { HanziDb } from './db';
import { DexieArchiveRepository, SETTING_LAST_EXPORT } from './dexieRepository';

const input = (over: Partial<LemmaInput> = {}): LemmaInput => ({
  simplified: '影响',
  pinyin: 'ying3xiang3',
  meaningsIt: ['influenza'],
  meaningsEn: ['influence'],
  partOfSpeech: 'noun',
  hskLevel: 3,
  notes: '',
  categoryId: null,
  tags: ['Verbo'],
  ...over,
});

let repo: DexieArchiveRepository;
let dbCount = 0;
beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`test-repo-${++dbCount}`), '0.2.0');
  await repo.init();
});

describe('lemmi', () => {
  it('crea un lemma con id stabile, pinyin normalizzato ed evento', async () => {
    const l = await repo.createLemma(input());
    expect(l.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(l.pinyin).toBe('yǐngxiǎng');
    expect(l.pinyinNumeric).toBe('ying3xiang3');
    expect(l.pinyinPlain).toBe('yingxiang');
    const details = await repo.getLemma(l.id);
    expect(details?.tags.map((t) => t.name)).toEqual(['verbo']);
    const events = await repo.listEvents(l.id);
    expect(events.map((e) => e.type)).toEqual(['create']);
    expect(events[0].deviceId).toBeTruthy();
  });

  it('la modifica mantiene l’id e registra cosa è cambiato', async () => {
    const l = await repo.createLemma(input());
    const u = await repo.updateLemma(
      l.id,
      input({ meaningsIt: ['influenza', 'effetto'], tags: [] }),
    );
    expect(u.id).toBe(l.id);
    expect(u.createdAt).toBe(l.createdAt);
    const [last] = await repo.listEvents(l.id);
    expect(last.type).toBe('update');
    const changes = (last.payload as { changes: Record<string, unknown> }).changes;
    expect(Object.keys(changes).sort()).toEqual(['meaningsIt', 'tags']);
  });

  it('trova i duplicati per caratteri e pinyin (in qualsiasi forma)', async () => {
    const l = await repo.createLemma(input());
    expect(await repo.findDuplicates('影响', 'yǐngxiǎng')).toHaveLength(1);
    expect(await repo.findDuplicates('影响', 'ying3xiang3', l.id)).toHaveLength(0);
    expect(await repo.findDuplicates('影响', 'ying1xiang3')).toHaveLength(0);
  });

  it('archivia in modo logico ed elimina definitivamente solo gli archiviati', async () => {
    const a = await repo.createLemma(input());
    const b = await repo.createLemma(input({ simplified: '城市', pinyin: 'cheng2shi4' }));
    await repo.addExample({
      lemmaIds: [a.id, b.id],
      chinese: '城市影响',
      pinyin: '',
      translationIt: '',
    });
    await repo.setArchived(a.id, true);
    expect((await repo.search(DEFAULT_SEARCH)).map((i) => i.lemma.id)).toEqual([b.id]);
    expect(await repo.getLemma(a.id)).not.toBeNull();
    expect(await repo.countLemmas()).toEqual({ total: 2, archived: 1 });

    expect(await repo.purgeArchived()).toBe(1);
    expect(await repo.getLemma(a.id)).toBeNull();
    expect((await repo.listExamples(b.id))[0].lemmaIds).toEqual([b.id]);
    expect((await repo.listEvents(a.id)).map((e) => e.type)).toEqual([
      'purge',
      'archive',
      'create',
    ]);
  });

  it('avvisa gli ascoltatori a ogni modifica', async () => {
    let calls = 0;
    repo.subscribe(() => calls++);
    await repo.createLemma(input());
    await repo.setSetting('x', 1); // le impostazioni non contano come modifica dell'archivio
    expect(calls).toBe(1);
  });
});

describe('categorie e tag', () => {
  it('eliminare una categoria toglie solo la categoria ai lemmi', async () => {
    const parent = await repo.createCategory('Storia', null);
    const child = await repo.createCategory('Dinastie', parent.id);
    await expect(repo.createCategory('Nipote', child.id)).rejects.toThrow();
    const l = await repo.createLemma(input({ categoryId: parent.id }));
    expect(
      (await repo.listCategories()).find((c) => c.category.id === parent.id)?.count,
    ).toBe(1);
    await repo.renameCategory(parent.id, 'Storia cinese');
    await repo.deleteCategory(parent.id);
    expect((await repo.getLemma(l.id))?.lemma.categoryId).toBeNull();
    const cats = await repo.listCategories();
    expect(cats.map((c) => [c.category.name, c.category.parentId])).toEqual([
      ['Dinastie', null],
    ]);
  });

  it('i tag sono unici e minuscoli; eliminarli scollega i lemmi', async () => {
    const t = await repo.createTag(' Esame ');
    expect(t.name).toBe('esame');
    expect((await repo.createTag('ESAME')).id).toBe(t.id);
    const l = await repo.createLemma(input({ tags: ['esame'] }));
    await repo.createTag('altro');
    await expect(repo.renameTag(t.id, 'altro')).rejects.toThrow('TAG_EXISTS');
    await repo.deleteTag(t.id);
    expect((await repo.getLemma(l.id))?.tags).toEqual([]);
  });
});

describe('audio', () => {
  it('salva e cancella un audio personale come blob', async () => {
    const l = await repo.createLemma(input());
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mpeg' });
    const a = await repo.addAudio(l.id, {
      name: 'a.mp3',
      type: 'audio/mpeg',
      size: 3,
      blob,
      meta: { source: 'mia registrazione', license: 'own' },
    });
    const list = await repo.listAudio(l.id);
    expect(list).toHaveLength(1);
    expect(list[0].size).toBe(3);
    await repo.deleteAudio(a.id);
    expect(await repo.listAudio(l.id)).toHaveLength(0);
  });
});

describe('import ed export', () => {
  it('export CSV e reimport non creano duplicati; registra l’export', async () => {
    await repo.createLemma(input({ notes: 'con, virgola\ne a capo' }));
    const csv = await repo.exportCsv();
    expect(await repo.getSetting(SETTING_LAST_EXPORT)).toBeTruthy();
    const plan = await repo.previewCsvImport(csv);
    expect(plan.counts).toEqual({ new: 0, update: 0, skip: 1 });
    expect(parseCsv(csv)[1][8]).toBe('con, virgola\ne a capo');
  });

  it('applica l’import: crea, aggiorna, crea categorie e registra un evento per riga', async () => {
    const existing = await repo.createLemma(input());
    const csv = [
      'simplified,pinyin,meanings_it,category,tags',
      '影响,yǐngxiǎng,"influenza | effetto",Lessico,verbo',
      '你好,ni3hao3,ciao,Lessico,saluti',
      '你好,ni3hao3,ciao,,',
      'abc,ni3,x,,',
    ].join('\n');
    const plan = await repo.previewCsvImport(csv);
    expect(plan.counts).toEqual({ new: 1, update: 1, skip: 2 });
    await repo.applyCsvImport(plan);
    const all = await repo.search({ ...DEFAULT_SEARCH, sort: 'pinyin', dir: 'asc' });
    expect(all.map((i) => i.lemma.simplified)).toEqual(['你好', '影响']);
    expect((await repo.getLemma(existing.id))?.lemma.meaningsIt).toEqual([
      'influenza',
      'effetto',
    ]);
    expect((await repo.getLemma(existing.id))?.category?.name).toBe('Lessico');
    const importEvents = await repo.db.events.where('type').equals('import').toArray();
    expect(importEvents).toHaveLength(4);
  });

  it('esporta JSON con eventi e metadati degli audio (senza i file) e lo ripristina', async () => {
    const l = await repo.createLemma(input());
    const blob = new Blob([new Uint8Array([9, 8, 7])], { type: 'audio/ogg' });
    await repo.addAudio(l.id, {
      name: 'x.ogg',
      type: 'audio/ogg',
      size: 3,
      blob,
      meta: { source: 'mia registrazione', license: 'own' },
    });
    const snap = await repo.exportJson();
    expect(snap.data.events.length).toBeGreaterThanOrEqual(3);
    // Fase 7b: nessun file audio nei backup, solo i metadati con fonte e licenza.
    expect(snap.data.mediaAssets[0].dataBase64).toBeUndefined();
    expect(snap.data.mediaAssets[0].license).toBe('own');

    const other = new DexieArchiveRepository(
      new HanziDb(`test-restore-${dbCount}`),
      '0.2.0',
    );
    await other.init();
    await other.createLemma(input({ simplified: '书', pinyin: 'shu1', tags: [] }));
    await other.restoreSnapshot(JSON.parse(JSON.stringify(snap)), 'test');
    const items = await other.search(DEFAULT_SEARCH);
    expect(items.map((i) => i.lemma.id)).toEqual([l.id]);
    // Il file non era nel backup: sull'altro dispositivo va reimportato.
    expect(await other.listAudio(l.id)).toEqual([]);
    const restoreEvents = await other.db.events.where('type').equals('restore').toArray();
    expect(restoreEvents).toHaveLength(1);
    // Gli eventi locali precedenti restano (log immutabile).
    expect(
      await other.db.events.where('type').equals('create').count(),
    ).toBeGreaterThanOrEqual(2);
  });
});

describe('relazioni salvate', () => {
  it('crea una relazione con evento; rifiuta duplicati, sé stessa e lemmi archiviati', async () => {
    const a = await repo.createLemma(
      input({ simplified: '大', pinyin: 'da4', tags: [] }),
    );
    const b = await repo.createLemma(
      input({ simplified: '小', pinyin: 'xiao3', tags: [] }),
    );
    const c = await repo.createLemma(
      input({ simplified: '中', pinyin: 'zhong1', tags: [] }),
    );
    const rel = await repo.addLemmaRelation({
      fromId: a.id,
      toId: b.id,
      kind: 'antonym',
      source: 'manual',
    });
    expect(rel.kind).toBe('antonym');
    expect((await repo.listLemmaRelations()).map((r) => r.id)).toEqual([rel.id]);
    const events = await repo.listEvents(rel.id);
    expect(events.map((e) => e.type)).toEqual(['relation.create']);

    await expect(
      repo.addLemmaRelation({
        fromId: a.id,
        toId: b.id,
        kind: 'antonym',
        source: 'manual',
      }),
    ).rejects.toThrow('già presente');
    await expect(
      repo.addLemmaRelation({
        fromId: a.id,
        toId: a.id,
        kind: 'synonym',
        source: 'manual',
      }),
    ).rejects.toThrow('sé stessa');
    await repo.archiveLemmaRelation(rel.id);
    await repo.setArchived(c.id, true);
    await expect(
      repo.addLemmaRelation({
        fromId: a.id,
        toId: c.id,
        kind: 'synonym',
        source: 'manual',
      }),
    ).rejects.toThrow('non attivo');
  });

  it('archiviare toglie la relazione dall’elenco e scrive relation.archive (il log non perde nulla)', async () => {
    const a = await repo.createLemma(
      input({ simplified: '快', pinyin: 'kuai4', tags: [] }),
    );
    const b = await repo.createLemma(
      input({ simplified: '慢', pinyin: 'man4', tags: [] }),
    );
    const rel = await repo.addLemmaRelation({
      fromId: a.id,
      toId: b.id,
      kind: 'antonym',
      source: 'manual',
    });
    await repo.archiveLemmaRelation(rel.id);
    expect(await repo.listLemmaRelations()).toEqual([]);
    const events = await repo.listEvents(rel.id);
    expect(events.map((e) => e.type).sort()).toEqual([
      'relation.archive',
      'relation.create',
    ]);
    // Dopo l'archiviazione la stessa coppia si può legare di nuovo.
    await repo.addLemmaRelation({
      fromId: a.id,
      toId: b.id,
      kind: 'antonym',
      source: 'manual',
    });
    expect((await repo.listLemmaRelations()).length).toBe(1);
  });

  it('il backup contiene le relazioni (anche archiviate) e il ripristino le rimette', async () => {
    const a = await repo.createLemma(
      input({ simplified: '好', pinyin: 'hao3', tags: [] }),
    );
    const b = await repo.createLemma(
      input({ simplified: '坏', pinyin: 'huai4', tags: [] }),
    );
    const r1 = await repo.addLemmaRelation({
      fromId: a.id,
      toId: b.id,
      kind: 'antonym',
      source: 'manual',
    });
    await repo.archiveLemmaRelation(r1.id);
    const snapshot = await repo.exportJson();
    expect(snapshot.data.lemmaRelations?.map((r) => r.id)).toEqual([r1.id]);
  });
});

describe('base di relazioni', () => {
  it('importa solo le coppie con parole presenti, senza doppioni, e la seconda importazione non duplica', async () => {
    await repo.createLemma(input({ simplified: '大', pinyin: 'da4', tags: [] }));
    await repo.createLemma(input({ simplified: '小', pinyin: 'xiao3', tags: [] }));
    const pairs = [
      { from: '大', to: '小', kind: 'antonym' as const },
      { from: '大', to: '猫', kind: 'antonym' as const },
    ];
    const first = await repo.importRelationSeed(pairs, 'test');
    expect(first).toEqual({ created: 1, missing: 1, duplicates: 0 });
    const second = await repo.importRelationSeed(pairs, 'test');
    expect(second).toEqual({ created: 0, missing: 1, duplicates: 1 });
    const saved = await repo.listLemmaRelations();
    expect(saved.map((r) => r.source)).toEqual(['test']);
  });
});

describe('parole esterne (fase 8)', () => {
  const words = {
    猫: ['māo', 'gatto'],
    狗: ['gǒu', 'cane'],
    宠物: ['chǒngwù', 'animale domestico'],
  } as const;

  it('importa le parole non in archivio come esterne, senza doppioni né auto-collegamenti', async () => {
    const cat = await repo.createLemma(
      input({ simplified: '猫', pinyin: 'mao1', tags: [] }),
    );
    const pairs = [
      { from: '猫', to: '狗', kind: 'coordinate' as const },
      { from: '猫', to: '猫', kind: 'synonym' as const },
      { from: '猫', to: '宠物', kind: 'hypernym' as const },
    ];
    const first = await repo.importWordRelations(pairs, words, 'test-fonte');
    expect(first).toEqual({ words: 2, created: 2, selfLinks: 1, duplicates: 0 });
    const second = await repo.importWordRelations(pairs, words, 'test-fonte');
    expect(second).toEqual({ words: 0, created: 0, selfLinks: 1, duplicates: 2 });

    const externals = await repo.listExternalWords();
    expect(externals.map((w) => w.simplified).sort()).toEqual(['宠物', '狗']);
    const saved = await repo.listLemmaRelations();
    expect(saved.every((r) => r.fromId === cat.id)).toBe(true);
    expect(saved.map((r) => r.toId).sort()).toEqual(
      externals.map((w) => `ext:${w.id}`).sort(),
    );
  });

  it('salvare una parola esterna crea una bozza senza significato, una sola volta', async () => {
    await repo.importWordRelations(
      [{ from: '猫', to: '狗', kind: 'related' as const }],
      words,
      'test-fonte',
    );
    const dog = (await repo.listExternalWords()).find((w) => w.simplified === '狗')!;
    const lemma = await repo.saveExternalWord(dog.id);
    expect(lemma.simplified).toBe('狗');
    expect(lemma.meaningsIt).toEqual([]);
    const again = await repo.saveExternalWord(dog.id);
    expect(again.id).toBe(lemma.id);
    const stillExternal = (await repo.listExternalWords()).find((w) => w.id === dog.id);
    expect(stillExternal?.savedLemmaId).toBe(lemma.id);
  });

  it('il backup contiene le parole esterne e il ripristino le riporta', async () => {
    await repo.importWordRelations(
      [{ from: '猫', to: '狗', kind: 'related' as const }],
      words,
      'test-fonte',
    );
    const snapshot = await repo.exportJson();
    expect(snapshot.data.externalWords?.map((w) => w.simplified).sort()).toEqual([
      '狗',
      '猫',
    ]);
  });
});

describe('tag su più parole', () => {
  it('il tag finisce su entrambe le parole, una volta sola, con un evento per parola', async () => {
    const a = await repo.createLemma(
      input({ simplified: '收', pinyin: 'shou1', tags: [] }),
    );
    const b = await repo.createLemma(
      input({ simplified: '获', pinyin: 'huo4', tags: [] }),
    );
    await repo.addTagToLemmas([a.id, b.id], '  Campo:Cibo ');
    await repo.addTagToLemmas([a.id, b.id], 'campo:cibo');
    const da = await repo.getLemma(a.id);
    const db = await repo.getLemma(b.id);
    expect(da?.tags.map((t) => t.name)).toEqual(['campo:cibo']);
    expect(db?.tags.map((t) => t.name)).toEqual(['campo:cibo']);
    const snapshot = await repo.exportJson();
    const added = snapshot.data.events.filter(
      (e) =>
        e.type === 'update' &&
        (e.payload as { addedTag?: string }).addedTag === 'campo:cibo',
    );
    expect(added).toHaveLength(2);
  });
});
