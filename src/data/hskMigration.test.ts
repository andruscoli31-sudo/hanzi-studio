// Test della migrazione v8 → v9: copia di sicurezza prima di migrare, stato e livello dalla lista HSK 3.0 su un archivio di esempio di 1.244 parole.
// @vitest-environment node
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { HanziDb, SCHEMA_V8 } from './db';
import {
  BACKUP_DB_NAME,
  KEEP_BACKUPS,
  listPreMigrationBackups,
} from './preMigrationBackup';
import { loadHskIndex } from './hskList';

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
  ...(hskLevel ? { hskLevelSource: 'manual' } : {}),
  notes: '',
  categoryId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  archived: false,
});

/** Archivio di esempio nella v8: 967 parole della lista e 277 che non ci sono (dati inventati dal test). */
async function populateV8(name: string) {
  const index = await loadHskIndex();
  const inList = [...index.byZh.keys()].slice(0, 967);
  const outOfList = Array.from({ length: 277 }, (_, i) => `非表${i}`);
  const old = new Dexie(name);
  old.version(8).stores(SCHEMA_V8);
  await old.open();
  const rows = [
    ...inList.map((zh, i) => lemma(`in${i}`, zh, i === 0 ? 6 : null)),
    ...outOfList.map((zh, i) => lemma(`out${i}`, zh)),
  ];
  await old.table('lemmas').bulkAdd(rows);
  await old.table('settings').put({ key: 'deviceId', value: 'dev-test' });
  old.close();
  return { inList, index };
}

describe('migrazione v8 → v9 (lista HSK 3.0)', () => {
  it('crea la copia, assegna stato e livello a 1.244 parole e conserva i livelli già presenti', async () => {
    const name = 'test-hsk-migr';
    const { inList, index } = await populateV8(name);
    const db = new HanziDb(name);
    await db.open();
    expect(db.verno).toBe(11);

    // Copia di sicurezza fatta prima di migrare, con tutte le 1.244 parole com'erano.
    const backups = await listPreMigrationBackups();
    expect(backups).toHaveLength(1);
    expect(backups[0]).toMatchObject({ fromVersion: 8, toVersion: 11 });
    expect(backups[0].counts.lemmas).toBe(1244);

    const lemmas = await db.lemmas.toArray();
    expect(lemmas).toHaveLength(1244);
    expect(lemmas.filter((l) => l.hskState === 'in lista')).toHaveLength(967);
    expect(lemmas.filter((l) => l.hskState === 'fuori lista')).toHaveLength(277);
    // Le parole fuori lista non hanno livello.
    expect(
      lemmas
        .filter((l) => l.hskState === 'fuori lista')
        .every((l) => l.hskLevel === null),
    ).toBe(true);
    // Il livello inserito a mano non si tocca; gli altri vengono dalla lista, con fonte `list`.
    const first = lemmas.find((l) => l.id === 'in0')!;
    expect(first).toMatchObject({
      hskLevel: 6,
      hskLevelSource: 'manual',
      hskState: 'in lista',
    });
    const second = lemmas.find((l) => l.id === 'in1')!;
    expect(second).toMatchObject({
      hskLevel: index.byZh.get(inList[1])!.level,
      hskLevelSource: 'list',
    });

    // Un evento per ogni lemma cambiato e il riepilogo nelle impostazioni.
    const events = await db.events.toArray();
    expect(events).toHaveLength(1244);
    expect((events[0].payload as { reason: string }).reason).toBe('migration.hsk-list');
    const summary = (await db.settings.get('hsk.migration'))?.value as Record<
      string,
      number
    >;
    expect(summary).toMatchObject({
      lemmas: 1244,
      inList: 967,
      outOfList: 277,
      levelsAssigned: 966,
    });
    db.close();

    // Una seconda apertura non rifà la copia e non cambia niente.
    const again = new HanziDb(name);
    await again.open();
    expect(await listPreMigrationBackups()).toHaveLength(1);
    expect(await again.events.count()).toBe(1244);
    again.close();
  });

  it('tiene solo le ultime copie di sicurezza', async () => {
    await Dexie.delete(BACKUP_DB_NAME);
    for (let i = 0; i < KEEP_BACKUPS + 2; i++) {
      const name = `test-hsk-prune-${i}`;
      const old = new Dexie(name);
      old.version(8).stores(SCHEMA_V8);
      await old.open();
      await old.table('lemmas').add(lemma('a', '书'));
      old.close();
      const db = new HanziDb(name);
      await db.open();
      db.close();
      await new Promise((r) => setTimeout(r, 5));
    }
    expect(await listPreMigrationBackups()).toHaveLength(KEEP_BACKUPS);
  });

  it('un archivio nuovo (primo avvio) non crea nessuna copia', async () => {
    await Dexie.delete(BACKUP_DB_NAME);
    const db = new HanziDb('test-hsk-fresh');
    await db.open();
    expect(await listPreMigrationBackups()).toHaveLength(0);
    db.close();
  });
});
