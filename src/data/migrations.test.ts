// Test della migrazione Dexie d'esempio: i dati della versione 1 sopravvivono e vengono aggiornati alla versione 2.
// @vitest-environment node
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { HanziDb, SCHEMA_V1, SCHEMA_VERSION } from './db';
import { applyExampleMigrationV2 } from './migrations';

describe('migrazioni dello schema', () => {
  it('lo schema attuale è la versione 1', async () => {
    const db = new HanziDb('test-migr-v1');
    await db.open();
    expect(SCHEMA_VERSION).toBe(1);
    expect(db.verno).toBe(1);
    expect(db.tables.map((t) => t.name).sort()).toEqual(Object.keys(SCHEMA_V1).sort());
    db.close();
  });

  it('la migrazione d’esempio v1 → v2 conserva i dati e aggiunge l’indice', async () => {
    const name = 'test-migr-v2';
    const v1 = new HanziDb(name);
    await v1.lemmas.add({
      id: 'l1',
      simplified: '书',
      pinyin: 'shū',
      pinyinNumeric: 'shu1',
      pinyinPlain: 'shu',
      meaningsIt: ['libro'],
      meaningsEn: [],
      hskLevel: 1,
      notes: '',
      categoryId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      archived: false,
    } as never);
    v1.close();

    const v2 = new Dexie(name);
    v2.version(1).stores(SCHEMA_V1);
    applyExampleMigrationV2(v2);
    await v2.open();
    expect(v2.verno).toBe(2);
    const lemma = await v2.table('lemmas').get('l1');
    expect(lemma.simplified).toBe('书');
    expect(lemma.partOfSpeech).toBeNull();
    expect(await v2.table('lemmas').where('partOfSpeech').equals('noun').count()).toBe(0);
    v2.close();
  });
});
