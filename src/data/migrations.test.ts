// Test delle migrazioni Dexie: v1–v4 passano alla v5 conservando i dati; indice legacyId (v4); HSK 2.0 → tag (v5).
// @vitest-environment node
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import {
  HanziDb,
  SCHEMA_V1,
  SCHEMA_V3,
  SCHEMA_V4,
  SCHEMA_V5,
  SCHEMA_V6,
  SCHEMA_V7,
  SCHEMA_V13,
  SCHEMA_V14,
  SCHEMA_VERSION,
} from './db';
import { DexieArchiveRepository } from './dexieRepository';

const lemma = (id: string, simplified: string, hskLevel: number | null = null) => ({
  id,
  simplified,
  pinyin: 'shū',
  pinyinNumeric: 'shu1',
  pinyinPlain: 'shu',
  meaningsIt: ['libro'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel,
  notes: '',
  categoryId: 'c1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  archived: false,
});

/** Crea un archivio già popolato come lo lasciava una versione precedente dell'app. */
async function populate(name: string, version: 1 | 2) {
  const old = new Dexie(name);
  old.version(1).stores(SCHEMA_V1);
  if (version === 2) old.version(2).stores(SCHEMA_V1);
  await old.table('lemmas').bulkAdd([lemma('l1', '书'), lemma('l2', '你好')]);
  await old
    .table('categories')
    .add({ id: 'c1', name: 'Scuola', parentId: null, order: 0 });
  await old.table('tags').add({ id: 't1', name: 'base' });
  await old.table('lemmaTags').add({ lemmaId: 'l1', tagId: 't1' });
  await old.table('examples').add({
    id: 'e1',
    lemmaIds: ['l1'],
    chinese: '我有一本书',
    pinyin: 'wǒ yǒu yì běn shū',
    translationIt: 'Ho un libro',
    createdAt: '2026-01-01T00:00:00.000Z',
  });
  await old.table('events').add({
    id: 'ev1',
    type: 'create',
    entityType: 'lemma',
    entityId: 'l1',
    payload: {},
    createdAt: '2026-01-01T00:00:00.000Z',
    deviceId: 'dev',
  });
  await old.table('settings').put({ key: 'deviceId', value: 'dev' });
  old.close();
}

/** Il lemma com'era prima della v9: senza lo stato e il livello che la lista HSK aggiunge (provato a parte). */
const intact = <T extends object | undefined>(row: T): T => {
  if (!row) return row;
  const r = { ...row } as Record<string, unknown>;
  delete r.hskState;
  if (r.hskLevelSource === 'list') {
    r.hskLevel = null;
    delete r.hskLevelSource;
  }
  return r as T;
};

describe('migrazioni dello schema', () => {
  it('lo schema attuale ha ripasso, legacyId, testi (v6), audio delle frasi (v7), grammatica (v8) e lista HSK (v9)', async () => {
    const db = new HanziDb('test-migr-v4-now');
    await db.open();
    expect(SCHEMA_VERSION).toBe(14);
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect(db.tables.map((t) => t.name).sort()).toEqual(Object.keys(SCHEMA_V14).sort());
    for (const table of ['lemmas', 'examples', 'srsStates', 'reviews']) {
      expect(db.table(table).schema.idxByName.legacyId).toBeDefined();
    }
    expect(db.tables.map((t) => t.name)).toEqual(
      expect.arrayContaining(['srsStates', 'reviews', 'sessions']),
    );
    db.close();
  });

  it.each([1, 2] as const)(
    'un archivio della versione %i passa alla 5 senza perdere dati',
    async (from) => {
      const name = `test-migr-from-${from}`;
      await populate(name, from);

      const db = new HanziDb(name);
      await db.open();
      expect(db.verno).toBe(SCHEMA_VERSION);
      // Tutti i dati di prima sono ancora lì, uguali.
      expect((await db.lemmas.toArray()).map((l) => l.simplified).sort()).toEqual([
        '书',
        '你好',
      ]);
      expect(intact(await db.lemmas.get('l1'))).toEqual(lemma('l1', '书'));
      expect((await db.categories.get('c1'))?.name).toBe('Scuola');
      expect(await db.lemmaTags.count()).toBe(1);
      expect((await db.examples.get('e1'))?.chinese).toBe('我有一本书');
      expect((await db.events.get('ev1'))?.type).toBe('create');
      expect((await db.settings.get('deviceId'))?.value).toBe('dev');
      // Le tabelle nuove esistono e sono vuote.
      expect(await db.srsStates.count()).toBe(0);
      expect(await db.reviews.count()).toBe(0);
      expect(await db.sessions.count()).toBe(0);
      // Gli indici nuovi funzionano: lo stesso lemma e la stessa competenza non si duplicano.
      const base = {
        lemmaId: 'l1',
        competency: 'recognition' as const,
        due: '2026-01-02T00:00:00.000Z',
        stability: 1,
        difficulty: 5,
        reps: 1,
        lapses: 0,
        state: 2 as const,
        lastReview: '2026-01-01T00:00:00.000Z',
        paramsVersion: 'x',
        learningSteps: 0,
        scheduledDays: 1,
        elapsedDays: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };
      await db.srsStates.add({ ...base, id: 's1' });
      await expect(db.srsStates.add({ ...base, id: 's2' })).rejects.toThrow();
      await db.srsStates.add({ ...base, id: 's3', competency: 'recall' });
      expect(await db.srsStates.where('lemmaId').equals('l1').count()).toBe(2);
      db.close();
    },
  );

  it('il repository funziona su un archivio migrato e lo include nell’istantanea', async () => {
    const name = 'test-migr-repo';
    await populate(name, 1);
    const repo = new DexieArchiveRepository(new HanziDb(name), '0.5.0');
    await repo.init();
    const snap = await repo.snapshot({ includeMedia: false });
    expect(snap.schemaVersion).toBe(SCHEMA_VERSION);
    expect(snap.data.texts).toEqual([]);
    expect(snap.data.lemmas).toHaveLength(2);
    expect(snap.data.srsStates).toEqual([]);
    expect(snap.data.reviews).toEqual([]);
    expect(snap.data.sessions).toEqual([]);
    await repo.recordReview({
      lemmaId: 'l1',
      competency: 'recognition',
      rating: 3,
      responseMs: 4000,
      sessionId: null,
    });
    expect((await repo.snapshot({ includeMedia: false })).data.srsStates).toHaveLength(1);
  });

  it('v3 → v4: dati di prova del ripasso intatti, nessun legacyId inventato, indice utilizzabile', async () => {
    const name = 'test-migr-v3-v4';
    const v3 = new Dexie(name);
    v3.version(1).stores(SCHEMA_V1);
    v3.version(2).stores(SCHEMA_V1);
    v3.version(3).stores(SCHEMA_V3);
    const state = {
      id: 's1',
      lemmaId: 'l1',
      competency: 'recognition',
      due: '2026-01-05T00:00:00.000Z',
      stability: 4,
      difficulty: 5,
      reps: 2,
      lapses: 0,
      state: 2,
      lastReview: '2026-01-01T00:00:00.000Z',
      paramsVersion: 'fsrs6-default-nofuzz-1',
      learningSteps: 0,
      scheduledDays: 4,
      elapsedDays: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const review = {
      id: 'r1',
      lemmaId: 'l1',
      competency: 'recognition',
      rating: 3,
      answeredAt: '2026-01-01T00:00:00.000Z',
      responseMs: 3000,
      sessionId: 'x1',
      previousState: null,
    };
    await v3
      .table('lemmas')
      .bulkAdd([lemma('l1', '书'), { ...lemma('l2', '水'), legacyId: '' }]);
    await v3.table('srsStates').add(state);
    await v3.table('reviews').add(review);
    await v3.table('sessions').add({
      id: 'x1',
      startedAt: '2026-01-01T00:00:00.000Z',
      endedAt: '2026-01-01T00:05:00.000Z',
      plannedCount: 1,
      completedCount: 1,
      mode: 'today',
    });
    await v3.table('examples').add({
      id: 'e1',
      lemmaIds: ['l1'],
      chinese: '我有书',
      pinyin: '',
      translationIt: '',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    v3.close();

    const db = new HanziDb(name);
    await db.open();
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect(intact(await db.lemmas.get('l1'))).toEqual(lemma('l1', '书'));
    // Un legacyId vuoto (mai scritto dall'app, ma possibile) viene tolto invece di finire nell'indice.
    expect(intact(await db.lemmas.get('l2'))).toEqual(lemma('l2', '水'));
    expect(await db.srsStates.get('s1')).toEqual(state);
    expect(await db.reviews.get('r1')).toEqual(review);
    expect(await db.sessions.count()).toBe(1);
    expect(await db.examples.count()).toBe(1);
    // Nessuna riga esistente ha un legacyId; le righe nuove lo hanno e si trovano con l'indice.
    expect(await db.lemmas.where('legacyId').above('').count()).toBe(0);
    await db.lemmas.add({ ...lemma('l3', '火'), legacyId: 'hanzisrs:dict:7' } as never);
    expect(
      (await db.lemmas.where('legacyId').equals('hanzisrs:dict:7').first())?.id,
    ).toBe('l3');
    db.close();
  });

  it('v4 → v5: un lemma con hskLevel 1 diventa null con il tag hsk2.0-1; uno con null resta uguale', async () => {
    const name = 'test-migr-v4-v5';
    const v4 = new Dexie(name);
    v4.version(1).stores(SCHEMA_V1);
    v4.version(2).stores(SCHEMA_V1);
    v4.version(3).stores(SCHEMA_V3);
    v4.version(4).stores(SCHEMA_V4);
    await v4
      .table('lemmas')
      .bulkAdd([lemma('l1', '书', 1), lemma('l2', '水', null), lemma('l3', '火', 6)]);
    // Il tag esiste già (con un altro lemma): si riusa, non si duplica.
    await v4.table('tags').bulkAdd([
      { id: 't1', name: 'base' },
      { id: 't6', name: 'hsk2.0-6' },
    ]);
    await v4.table('lemmaTags').add({ lemmaId: 'l1', tagId: 't1' });
    await v4.table('events').add({
      id: 'ev1',
      type: 'create',
      entityType: 'lemma',
      entityId: 'l1',
      payload: {},
      createdAt: '2026-01-01T00:00:00.000Z',
      deviceId: 'dev',
    });
    await v4.table('settings').put({ key: 'deviceId', value: 'dev' });
    v4.close();

    const db = new HanziDb(name);
    await db.open();
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect(intact(await db.lemmas.get('l1'))).toEqual(lemma('l1', '书', null));
    expect(intact(await db.lemmas.get('l2'))).toEqual(lemma('l2', '水', null));
    expect(intact(await db.lemmas.get('l3'))?.hskLevel).toBeNull();
    const tagsOf = async (id: string) => {
      const links = await db.lemmaTags.where('lemmaId').equals(id).toArray();
      const tags = await db.tags.bulkGet(links.map((l) => l.tagId));
      return tags.map((t) => t?.name).sort();
    };
    expect(await tagsOf('l1')).toEqual(['base', 'hsk2.0-1']);
    expect(await tagsOf('l2')).toEqual([]);
    expect(await tagsOf('l3')).toEqual(['hsk2.0-6']);
    expect(await db.tags.where('name').equals('hsk2.0-6').count()).toBe(1);
    // Il log tiene traccia: un evento per lemma cambiato con il livello di prima, uno per il tag creato.
    const events = await db.events.toArray();
    expect(events.find((e) => e.id === 'ev1')).toBeDefined();
    const updates = events.filter(
      (e) =>
        e.type === 'update' &&
        e.entityType === 'lemma' &&
        (e.payload as { reason?: string }).reason === 'migration.hsk3',
    );
    expect(updates.map((e) => e.entityId).sort()).toEqual(['l1', 'l3']);
    expect(updates.find((e) => e.entityId === 'l1')?.payload).toMatchObject({
      reason: 'migration.hsk3',
      changes: { hskLevel: { from: 1, to: null }, tags: { added: ['hsk2.0-1'] } },
    });
    expect(updates.every((e) => e.deviceId === 'dev')).toBe(true);
    expect(
      events.filter((e) => e.type === 'create' && e.entityType === 'tag'),
    ).toHaveLength(1);
    db.close();
  });

  it('v4 → v5 senza livelli: nessuna modifica e nessun evento', async () => {
    const name = 'test-migr-v4-v5-empty';
    const v4 = new Dexie(name);
    v4.version(1).stores(SCHEMA_V1);
    v4.version(4).stores(SCHEMA_V4);
    await v4.table('lemmas').add(lemma('l1', '书', null));
    v4.close();
    const db = new HanziDb(name);
    await db.open();
    expect(intact(await db.lemmas.get('l1'))).toEqual(lemma('l1', '书', null));
    // Nessuna modifica dei livelli 2.0 e nessun tag; l'unico evento è l'assegnazione della lista (v9).
    const events = await db.events.toArray();
    expect(events.map((e) => (e.payload as { reason: string }).reason)).toEqual([
      'migration.hsk-list',
    ]);
    expect(await db.tags.count()).toBe(0);
    db.close();
  });

  it('ripristinare un backup di prima della v5 converte i livelli 2.0 come la migrazione', async () => {
    const repo = new DexieArchiveRepository(new HanziDb('test-restore-v4'), '0.6.0');
    await repo.init();
    const snap = await repo.snapshot({ includeMedia: false });
    const old = {
      ...snap,
      formatVersion: 1,
      schemaVersion: 4,
      data: { ...snap.data, lemmas: [lemma('l1', '书', 2), lemma('l2', '水', null)] },
    };
    await repo.restoreSnapshot(old as never, 'file');
    // Il livello 2.0 non è un livello: sparisce e, se la parola è nella lista 3.0, lo dà la lista (fonte `list`).
    expect(await repo.db.lemmas.get('l1')).toMatchObject({
      hskLevelSource: 'list',
      hskState: 'in lista',
    });
    expect((await repo.getLemma('l1'))?.tags.map((t) => t.name)).toEqual(['hsk2.0-2']);
    expect(intact(await repo.db.lemmas.get('l2'))).toEqual(lemma('l2', '水', null));
    // Un backup della v5 resta com'è: lì il livello è già HSK 3.0.
    await repo.restoreSnapshot(
      {
        ...snap,
        formatVersion: 1,
        data: { ...snap.data, lemmas: [lemma('l1', '书', 2)] },
      } as never,
      'file',
    );
    expect((await repo.db.lemmas.get('l1'))?.hskLevel).toBe(2);
  });

  it('v5 → v6: dati intatti e tabella dei testi nuova, vuota e utilizzabile', async () => {
    const name = 'test-migr-v5-v6';
    const v5 = new Dexie(name);
    v5.version(1).stores(SCHEMA_V1);
    v5.version(2).stores(SCHEMA_V1);
    v5.version(3).stores(SCHEMA_V3);
    v5.version(4).stores(SCHEMA_V4);
    v5.version(5).stores(SCHEMA_V5);
    await v5.table('lemmas').add(lemma('l1', '书', 2));
    await v5.table('settings').put({ key: 'deviceId', value: 'dev' });
    v5.close();

    const db = new HanziDb(name);
    await db.open();
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect(intact(await db.lemmas.get('l1'))).toEqual(lemma('l1', '书', 2));
    expect(await db.texts.count()).toBe(0);
    db.close();

    const repo = new DexieArchiveRepository(new HanziDb(name), '0.7.1');
    await repo.init();
    const text = await repo.createText({ title: 'T', body: '我有书。', source: 'mio' });
    expect((await repo.listTexts()).map((t) => t.id)).toEqual([text.id]);
    const snap = await repo.snapshot({ includeMedia: false });
    expect(snap.data.texts).toHaveLength(1);
  });

  it('un backup senza testi (versioni precedenti) lascia i testi locali', async () => {
    const repo = new DexieArchiveRepository(new HanziDb('test-restore-texts'), '0.7.1');
    await repo.init();
    await repo.createText({ title: 'T', body: '我有书。', source: 'mio' });
    const snap = await repo.snapshot({ includeMedia: false });
    const { texts: _texts, ...oldData } = snap.data;
    void _texts;
    await repo.restoreSnapshot(
      { ...snap, formatVersion: 1, schemaVersion: 5, data: oldData },
      'file',
    );
    expect(await repo.listTexts()).toHaveLength(1);
  });

  it('v6 → v7: gli audio senza fonte né licenza ricevono needsMetadata, con un evento', async () => {
    const name = 'test-migr-v6-v7';
    const v6 = new Dexie(name);
    v6.version(1).stores(SCHEMA_V1);
    v6.version(2).stores(SCHEMA_V1);
    v6.version(3).stores(SCHEMA_V3);
    v6.version(4).stores(SCHEMA_V4);
    v6.version(5).stores(SCHEMA_V5);
    v6.version(6).stores(SCHEMA_V6);
    await v6.table('lemmas').add(lemma('l1', '书', 2));
    await v6.table('mediaAssets').add({
      id: 'm1',
      lemmaId: 'l1',
      kind: 'audio',
      mimeType: 'audio/mpeg',
      name: 'vecchio.mp3',
      size: 3,
      blob: new Blob(['abc']),
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    await v6.table('settings').put({ key: 'deviceId', value: 'dev' });
    v6.close();

    const db = new HanziDb(name);
    await db.open();
    expect(db.verno).toBe(SCHEMA_VERSION);
    const asset = await db.mediaAssets.get('m1');
    expect(asset?.needsMetadata).toBe(true);
    expect(asset?.name).toBe('vecchio.mp3');
    const events = await db.events.where('entityId').equals('m1').toArray();
    expect(events).toHaveLength(1);
    expect(events[0].payload).toMatchObject({ reason: 'migration.audioMetadata' });
    expect(await db.mediaAssets.where('exampleId').equals('x').count()).toBe(0);
    db.close();

    // Fuori dagli esercizi finché non si completano fonte e licenza.
    const repo = new DexieArchiveRepository(new HanziDb(name), '0.7.2');
    await repo.init();
    expect((await repo.loadStudyData()).audioLemmaIds.size).toBe(0);
    await repo.updateAudioMeta('m1', { source: 'mia registrazione', license: 'own' });
    expect((await repo.db.mediaAssets.get('m1'))?.needsMetadata).toBeUndefined();
    expect([...(await repo.loadStudyData()).audioLemmaIds]).toEqual(['l1']);
  });

  it('v7 → v8: dati intatti e tabelle della grammatica nuove, vuote e utilizzabili', async () => {
    const name = 'test-migr-v7-v8';
    const v7 = new Dexie(name);
    v7.version(1).stores(SCHEMA_V1);
    v7.version(2).stores(SCHEMA_V1);
    v7.version(3).stores(SCHEMA_V3);
    v7.version(4).stores(SCHEMA_V4);
    v7.version(5).stores(SCHEMA_V5);
    v7.version(6).stores(SCHEMA_V6);
    v7.version(7).stores(SCHEMA_V7);
    await v7.table('lemmas').add(lemma('l1', '把', 3));
    await v7.table('settings').put({ key: 'deviceId', value: 'dev' });
    v7.close();

    const db = new HanziDb(name);
    await db.open();
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect((await db.lemmas.get('l1'))?.simplified).toBe('把');
    expect(await db.grammarStates.count()).toBe(0);
    expect(await db.grammarReviews.count()).toBe(0);
    expect(db.grammarStates.schema.idxByName.structureId.unique).toBe(true);
    db.close();

    const repo = new DexieArchiveRepository(new HanziDb(name), '0.7.3');
    await repo.init();
    await repo.recordGrammarReview({
      structureId: 'ba',
      rating: 3,
      responseMs: 1000,
      outcome: { steps: [], errors: [] },
    });
    expect(await repo.listGrammarStates()).toHaveLength(1);
  });

  it('v13 → v14: dati intatti; obiettivi, mascotte e monete nuovi, vuoti e utilizzabili', async () => {
    const name = 'test-migr-v13-v14';
    const v13 = new Dexie(name);
    v13.version(13).stores(SCHEMA_V13);
    await v13.table('lemmas').add(lemma('l1', '鱼', 2));
    const day = {
      id: '2026-12-29',
      dueAtStart: 3,
      goal: 100,
      points: 42,
      createdAt: '2026-12-29T08:00:00.000Z',
      updatedAt: '2026-12-29T08:00:00.000Z',
    };
    await v13.table('days').add(day);
    await v13.table('settings').put({ key: 'deviceId', value: 'dev' });
    v13.close();

    const db = new HanziDb(name);
    await db.open();
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect((await db.lemmas.get('l1'))?.simplified).toBe('鱼');
    expect(await db.days.get(day.id)).toEqual(day);
    expect(await db.dailyPlans.count()).toBe(0);
    expect(await db.mascots.count()).toBe(0);
    expect(await db.coinMoves.count()).toBe(0);
    db.close();

    const repo = new DexieArchiveRepository(new HanziDb(name), '0.17.0');
    await repo.init();
    await repo.pond.activate({ level: 1 });
    expect((await repo.pond.state())?.balance).toBe(100);
  });
});
