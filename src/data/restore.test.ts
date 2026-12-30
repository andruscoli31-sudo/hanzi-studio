// Test di esportazione, ripristino e copie di sicurezza: ciclo completo identico, file non validi senza effetti, formato 1.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { BackupFormatError, sealSnapshot } from '../core/archiveBackup';
import { readTutorImport } from '../core/activityImport';
import { TUTOR_EXAMPLE } from '../core/tutorPrompt';
import { ARCHIVE_TABLES } from '../core/model';
import type { ArchiveSnapshot } from '../core/model';
import { HanziDb, SCHEMA_VERSION } from './db';
import { DexieArchiveRepository, SETTING_SAFETY_COPY } from './dexieRepository';

let n = 0;
const newRepo = async () => {
  const r = new DexieArchiveRepository(new HanziDb(`test-ripristino-${++n}`), '0.8.0');
  await r.init();
  return r;
};
const input = (simplified: string, pinyin: string) => ({
  simplified,
  pinyin,
  meaningsIt: ['x'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  tags: ['prova'],
});

/** Tutte le tabelle, con gli audio come byte: si confrontano due archivi interi. */
async function dump(repo: DexieArchiveRepository) {
  const out: Record<string, unknown[]> = {};
  for (const name of [...ARCHIVE_TABLES]) {
    const rows = await repo.db.table(name).toArray();
    out[name] =
      name === 'mediaAssets'
        ? await Promise.all(
            rows.map(async ({ blob, ...meta }) => ({
              ...meta,
              type: blob.type,
              bytes: [...new Uint8Array(await blob.arrayBuffer())],
            })),
          )
        : rows;
  }
  return out;
}

/** Riempie tutte le tabelle, con dati inventati. */
async function fill(repo: DexieArchiveRepository) {
  const category = await repo.createCategory('Casa', null);
  const book = await repo.createLemma({
    ...input('书', 'shu1'),
    categoryId: category.id,
  });
  const cat = await repo.createLemma(input('猫', 'mao1'));
  await repo.addExample({
    lemmaIds: [book.id],
    chinese: '我有书。',
    pinyin: 'wǒ yǒu shū',
    translationIt: 'Ho un libro.',
  });
  await repo.addAudio(book.id, {
    name: 'a.ogg',
    type: 'audio/ogg',
    size: 4,
    blob: new Blob([new Uint8Array([0, 255, 128, 7])], { type: 'audio/ogg' }),
    meta: { source: 'suono di prova', license: 'own' },
  });
  const session = await repo.startSession('today', 2);
  for (const lemmaId of [book.id, cat.id])
    await repo.recordReview({
      lemmaId,
      competency: 'recognition',
      rating: 3,
      responseMs: 900,
      sessionId: session.id,
    });
  await repo.createText({ title: 'T', body: '我有书。', source: 'mio' });
  await repo.recordGrammarReview({
    structureId: 'le',
    rating: 3,
    responseMs: 1,
    outcome: { steps: [], errors: [] },
  });
  await repo.addLemmaRelation({
    fromId: book.id,
    toId: cat.id,
    kind: 'related',
    source: 'manual',
  });
  await repo.importWordRelations(
    [{ from: '猫', to: '狗', kind: 'related' }],
    { 狗: ['gou3', 'cane'] },
    'fonte-di-prova',
  );
  await repo.db.aiItems.put({
    id: 'text:1',
    kind: 'text',
    section: 'texts',
    data: { title: 'prova' },
    importedAt: '2026-01-01T00:00:00.000Z',
  } as never);
  await repo.importActivities(readTutorImport(JSON.stringify(TUTOR_EXAMPLE)).activities);
  await repo.postponeActivity(TUTOR_EXAMPLE.activities[0].id);
  await repo.db.days.put({
    id: '2026-01-01',
    dueAtStart: 3,
    goal: 100,
    points: 12,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  await repo.pond.activate({ level: 1 });
  await repo.db.dailyPlans.put({
    id: '2026-01-01',
    createdAt: '2026-01-01T00:00:00.000Z',
    goals: [{ kind: 'review', target: 5 }],
    done: [null],
  });
  await repo.setSetting('srs.newCardsPerDay', 7);
  await repo.setSetting('ui.settings.revPerDay', 'custom');
  await repo.setSetting('backup.lastAt', '2026-01-01T00:00:00.000Z');
  await repo.setSetting('reader.mode', 'x');
  return { book, cat };
}

let repo: DexieArchiveRepository;
beforeEach(async () => {
  repo = await newRepo();
});

describe('ciclo completo', () => {
  it('esporta con gli audio → svuota → ripristina: ogni tabella è identica', async () => {
    await fill(repo);
    const file = JSON.stringify(await repo.exportJson({ includeMedia: true }), null, 2);
    const before = await dump(repo);
    for (const name of ARCHIVE_TABLES) expect(before[name], name).not.toHaveLength(0);

    const empty = await newRepo();
    const { snapshot, preview } = await empty.previewRestore(file);
    for (const t of preview.tables)
      expect([t.table, t.present, t.missing]).toEqual([t.table, 0, 0]);
    expect(preview.orphans).toEqual([]);
    await empty.restoreSnapshot(snapshot, 'file');
    const after = await dump(empty);

    // Preferenze: solo quelle classificate; le chiavi del vecchio dispositivo non arrivano.
    expect(after.settings).toEqual(
      expect.arrayContaining([
        { key: 'srs.newCardsPerDay', value: 7 },
        { key: 'ui.settings.revPerDay', value: 'custom' },
      ]),
    );
    expect(await empty.getSetting('backup.lastAt')).toBeUndefined();
    expect(await empty.getSetting('reader.mode')).toBeUndefined();
    expect(await empty.getDeviceId()).not.toBe(await repo.getDeviceId());

    // Eventi: tutti quelli del file, più quello del ripristino. L'evento «export» nasce dopo il file.
    const events = (rows: unknown[]) =>
      (rows as { id: string; type: string }[]).filter(
        (e) => !['export', 'restore'].includes(e.type),
      );
    expect(events(after.events)).toEqual(events(before.events));
    for (const name of ARCHIVE_TABLES)
      if (name !== 'settings' && name !== 'events')
        expect(after[name], name).toEqual(before[name]);

    // Un secondo giro parte dagli stessi dati e dà lo stesso contenuto.
    const again = await empty.snapshot({ includeMedia: true });
    expect({ ...again.data, events: 0 }).toEqual({ ...snapshot.data, events: 0 });
  });

  it('il file non contiene chiavi tecniche né il dispositivo nell’intestazione', async () => {
    await fill(repo);
    const s = await repo.exportJson();
    expect('deviceId' in s).toBe(false);
    expect(s.data.settings?.map((e) => e.key).sort()).toEqual([
      'srs.newCardsPerDay',
      'ui.settings.revPerDay',
    ]);
    expect(s.data.mediaAssets[0].dataBase64).toBeUndefined();
    expect(s.counts).toMatchObject({ lemmas: 2, reviews: 2, aiItems: 1, mediaAssets: 1 });
  });

  it('resta valido se il server riordina le chiavi del JSON', async () => {
    await fill(repo);
    const reorder = (v: unknown): unknown =>
      Array.isArray(v)
        ? v.map(reorder)
        : v && typeof v === 'object'
          ? Object.fromEntries(
              Object.entries(v)
                .reverse()
                .map(([k, x]) => [k, reorder(x)]),
            )
          : v;
    const remote = reorder(
      JSON.parse(JSON.stringify(await repo.snapshot({ includeMedia: false }))),
    );
    await expect(repo.previewRestore(remote)).resolves.toBeTruthy();
  });

  it('i dati aggiunti dopo l’export: l’anteprima li conta e il ripristino li toglie, tranne gli eventi', async () => {
    await fill(repo);
    const file = JSON.stringify(await repo.exportJson());
    const extra = await repo.createLemma(input('水', 'shui3'));
    const eventsBefore = await repo.db.events.toArray();
    const { snapshot, preview } = await repo.previewRestore(file);
    const row = (t: string) => preview.tables.find((x) => x.table === t);
    expect(row('lemmas')).toMatchObject({ added: 0, present: 2, missing: 1, removed: 1 });
    expect(row('events')).toMatchObject({ added: 0, removed: 0 });
    expect(row('events')!.missing).toBeGreaterThan(0);
    // Audio: il file ha solo i metadati, quello locale resta.
    expect(row('mediaAssets')).toMatchObject({ present: 1, removed: 0 });
    expect(preview.audioWithoutFile).toBe(0);
    await repo.restoreSnapshot(snapshot, 'file');
    expect(await repo.db.lemmas.get(extra.id)).toBeUndefined();
    expect(await repo.db.mediaAssets.count()).toBe(1);
    const ids = new Set((await repo.db.events.toArray()).map((e) => e.id));
    expect(eventsBefore.every((e) => ids.has(e.id))).toBe(true);
  });

  it('senza i file audio, su un altro dispositivo l’anteprima lo dice e l’evento conserva i metadati', async () => {
    await fill(repo);
    const other = await newRepo();
    const { snapshot, preview } = await other.previewRestore(
      JSON.stringify(await repo.exportJson()),
    );
    expect(preview.audioWithoutFile).toBe(1);
    await other.restoreSnapshot(snapshot, 'file');
    const event = (await other.db.events.where('type').equals('restore').toArray())[0];
    expect(
      (event.payload as { audioWithoutFile: unknown[] }).audioWithoutFile,
    ).toHaveLength(1);
  });
});

describe('file non validi: nessuna modifica', () => {
  const cases: [string, (s: ArchiveSnapshot, text: string) => string, string][] = [
    ['troncato', (_s, t) => t.slice(0, t.length / 2), 'notJson'],
    ['alterato', (_s, t) => t.replace('猫', '狗'), 'checksum'],
    [
      'con una riga in meno',
      (s) =>
        JSON.stringify({ ...s, data: { ...s.data, reviews: s.data.reviews!.slice(1) } }),
      'counts',
    ],
    [
      'con schemaVersion più recente',
      (s) => JSON.stringify({ ...s, schemaVersion: SCHEMA_VERSION + 1 }),
      'schemaTooNew',
    ],
    [
      'con formatVersion più recente',
      (s) => JSON.stringify({ ...s, formatVersion: 3 }),
      'formatTooNew',
    ],
  ];
  it.each(cases)('%s', async (_name, change, code) => {
    await fill(repo);
    const s = await repo.exportJson();
    const before = await dump(repo);
    const bad = change(s, JSON.stringify(s));
    await expect(repo.previewRestore(bad)).rejects.toMatchObject({ code });
    if (code !== 'notJson')
      // Anche chi salta l'anteprima viene fermato dal repository.
      await expect(repo.restoreSnapshot(JSON.parse(bad), 'file')).rejects.toBeInstanceOf(
        BackupFormatError,
      );
    expect(await dump(repo)).toEqual(before);
  });

  it('un errore durante la scrittura annulla tutto', async () => {
    await fill(repo);
    const s = await repo.snapshot({ includeMedia: false });
    const before = await dump(repo);
    const stop = () => {
      throw new Error('spazio esaurito');
    };
    repo.db.aiItems.hook('creating', stop);
    await expect(repo.restoreSnapshot(s, 'file')).rejects.toThrow('spazio esaurito');
    repo.db.aiItems.hook('creating').unsubscribe(stop);
    expect(await dump(repo)).toEqual(before);
  });
});

describe('formato 1', () => {
  it('su un archivio v12 si ripristina senza inventare ciò che il file non contiene', async () => {
    const { book } = await fill(repo);
    const lemma = (await repo.db.lemmas.get(book.id))!;
    const before = await dump(repo);
    const v1 = {
      format: 'hanzi-studio-archive',
      formatVersion: 1,
      schemaVersion: 6,
      appVersion: '0.7.1',
      exportedAt: '2026-01-01T00:00:00.000Z',
      deviceId: 'vecchio',
      data: {
        lemmas: [lemma],
        examples: [],
        categories: before.categories,
        tags: [],
        lemmaTags: [],
        mediaAssets: [],
        events: [],
        srsStates: [],
        reviews: [],
        sessions: [],
        texts: [],
      },
    };
    const { snapshot, preview } = await repo.previewRestore(JSON.stringify(v1));
    const absent = preview.tables.filter((t) => !t.inBackup).map((t) => t.table);
    expect(absent).toEqual([
      'grammarStates',
      'grammarReviews',
      'lemmaRelations',
      'externalWords',
      'aiItems',
      'activities',
      'activityProgress',
      'days',
      'dailyPlans',
      'mascots',
      'coinMoves',
      'settings',
    ]);
    await repo.restoreSnapshot(snapshot, 'file');
    const after = await dump(repo);
    expect(after.lemmas).toEqual([lemma]);
    // Ciò che il file non contiene resta com'era: né cancellato né riempito.
    for (const t of absent) expect(after[t], t).toEqual(before[t]);
    expect(await repo.getSetting('deviceId')).not.toBe('vecchio');
  });
});

describe('righe orfane', () => {
  it('si segnalano nell’anteprima e nell’evento, e si ripristinano senza scartarle', async () => {
    const { cat } = await fill(repo);
    const s = await repo.snapshot({ includeMedia: false });
    const broken = await sealSnapshot({
      ...s,
      data: { ...s.data, lemmas: s.data.lemmas.filter((l) => l.id !== cat.id) },
    });
    const { snapshot, preview } = await repo.previewRestore(broken);
    const tables = new Set(preview.orphans.map((o) => o.table));
    expect(tables).toEqual(
      new Set(['lemmaTags', 'srsStates', 'reviews', 'lemmaRelations']),
    );
    await repo.restoreSnapshot(snapshot, 'file');
    expect(await repo.db.srsStates.where('lemmaId').equals(cat.id).count()).toBe(1);
    expect(await repo.db.reviews.where('lemmaId').equals(cat.id).count()).toBe(1);
    const event = (await repo.db.events.where('type').equals('restore').toArray())[0];
    expect((event.payload as { orphans: unknown[] }).orphans).toEqual(preview.orphans);
    // L'app continua a funzionare: la coda ignora gli stati senza lemma.
    await expect(repo.loadStudyData()).resolves.toBeTruthy();
  });
});

describe('copie di sicurezza', () => {
  it('si crea, si elenca, si ripristina (audio compresi) e si elimina solo a richiesta', async () => {
    expect(await repo.listSafetyCopies()).toEqual([]);
    await fill(repo);
    const before = await dump(repo);
    const { info, text } = await repo.createSafetyCopy('restore');
    const second = await repo.createSafetyCopy('hanziSrs');
    expect(info).toMatchObject({ reason: 'restore', lemmaCount: 2 });
    expect(info.bytes).toBe(new TextEncoder().encode(text).length);
    expect((await repo.listSafetyCopies()).map((c) => c.id).sort()).toEqual(
      [info.id, second.info.id].sort(),
    );

    // Un archivio diverso prende il posto di quello attuale…
    const other = await newRepo();
    await repo.restoreSnapshot(await other.snapshot({ includeMedia: false }), 'file');
    expect(await repo.db.lemmas.count()).toBe(0);
    expect(await repo.db.mediaAssets.count()).toBe(0);
    // …e la copia lo riporta com'era.
    const copy = await repo.previewRestore((await repo.readSafetyCopy(info.id))!);
    await repo.restoreSnapshot(copy.snapshot, `safety:${info.id}`);
    const after = await dump(repo);
    for (const name of ARCHIVE_TABLES)
      if (name !== 'settings' && name !== 'events')
        expect(after[name], name).toEqual(before[name]);

    expect(await repo.listSafetyCopies()).toHaveLength(2);
    await repo.deleteSafetyCopy(info.id);
    expect((await repo.listSafetyCopies()).map((c) => c.id)).toEqual([second.info.id]);
    expect(await repo.readSafetyCopy(info.id)).toBeNull();
  });

  it('la copia salvata dalle versioni precedenti compare nell’elenco e si può ripristinare', async () => {
    await repo.createLemma(input('书', 'shu1'));
    const { checksum, counts, ...rest } = await repo.snapshot({ includeMedia: false });
    void checksum;
    void counts;
    const { aiItems, settings, ...data } = rest.data;
    void aiItems;
    void settings;
    const old = { ...rest, formatVersion: 1, deviceId: 'd', data };
    await repo.setSetting(SETTING_SAFETY_COPY, {
      createdAt: old.exportedAt,
      snapshot: old,
    });
    const [copy] = await repo.listSafetyCopies();
    expect(copy).toMatchObject({ reason: 'previous', lemmaCount: 1 });
    await expect(
      repo.previewRestore((await repo.readSafetyCopy(copy.id))!),
    ).resolves.toBeTruthy();
    await repo.deleteSafetyCopy(copy.id);
    expect(await repo.listSafetyCopies()).toEqual([]);
  });
});
