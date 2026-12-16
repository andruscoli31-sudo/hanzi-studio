// Test delle migrazioni Dexie: v1 → v3 e v2 → v3 conservano i dati; la migrazione d'esempio verso la v4 funziona.
// @vitest-environment node
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { HanziDb, SCHEMA_V1, SCHEMA_V3, SCHEMA_VERSION } from './db';
import { applyExampleMigrationV4 } from './migrations';
import { DexieArchiveRepository } from './dexieRepository';

const lemma = (id: string, simplified: string) => ({
  id,
  simplified,
  pinyin: 'shū',
  pinyinNumeric: 'shu1',
  pinyinPlain: 'shu',
  meaningsIt: ['libro'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: 1,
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

describe('migrazioni dello schema', () => {
  it('lo schema attuale è la versione 3 con le nuove tabelle del ripasso', async () => {
    const db = new HanziDb('test-migr-v3');
    await db.open();
    expect(SCHEMA_VERSION).toBe(3);
    expect(db.verno).toBe(3);
    expect(db.tables.map((t) => t.name).sort()).toEqual(Object.keys(SCHEMA_V3).sort());
    expect(db.tables.map((t) => t.name)).toEqual(
      expect.arrayContaining(['srsStates', 'reviews', 'sessions']),
    );
    db.close();
  });

  it.each([1, 2] as const)(
    'un archivio della versione %i passa alla 3 senza perdere dati',
    async (from) => {
      const name = `test-migr-from-${from}`;
      await populate(name, from);

      const db = new HanziDb(name);
      await db.open();
      expect(db.verno).toBe(3);
      // Tutti i dati di prima sono ancora lì, uguali.
      expect((await db.lemmas.toArray()).map((l) => l.simplified).sort()).toEqual([
        '书',
        '你好',
      ]);
      expect(await db.lemmas.get('l1')).toEqual(lemma('l1', '书'));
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
    const repo = new DexieArchiveRepository(new HanziDb(name), '0.3.0');
    await repo.init();
    const snap = await repo.snapshot({ includeMedia: false });
    expect(snap.schemaVersion).toBe(3);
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

  it('la migrazione d’esempio v3 → v4 conserva i dati e aggiunge l’indice', async () => {
    const name = 'test-migr-v4';
    const v3 = new HanziDb(name);
    await v3.lemmas.add(lemma('l1', '书') as never);
    v3.close();

    const v4 = new Dexie(name);
    v4.version(1).stores(SCHEMA_V1);
    v4.version(2).stores(SCHEMA_V1);
    v4.version(3).stores(SCHEMA_V3);
    applyExampleMigrationV4(v4);
    await v4.open();
    expect(v4.verno).toBe(4);
    const l = await v4.table('lemmas').get('l1');
    expect(l.simplified).toBe('书');
    expect(l.partOfSpeech).toBeNull();
    expect(await v4.table('lemmas').where('partOfSpeech').equals('noun').count()).toBe(0);
    v4.close();
  });
});
