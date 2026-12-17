// Test dell'import da Hanzi SRS nel repository: scrittura in una transazione, eventi, idempotenza, legacyId conservato.
// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTING_LEGACY_SETTINGS, parseHanziSrsBackup } from '../core/hanziSrs';
import type { HanziSrsBackup } from '../core/hanziSrs';
import fixtureJson from '../test/fixtures/hanzi-srs-sintetico.json';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

const NOW = new Date('2026-12-17T10:00:00.000Z');
let repo: DexieArchiveRepository;
let n = 0;

function backup(): HanziSrsBackup {
  const r = parseHanziSrsBackup(JSON.stringify(fixtureJson));
  if (!r.ok) throw new Error('fixture non valida');
  return r.backup;
}

beforeEach(async () => {
  repo = new DexieArchiveRepository(
    new HanziDb(`test-hanzisrs-${++n}`),
    '0.5.0',
    () => NOW,
  );
  await repo.init();
});

async function counts() {
  const db = repo.db;
  return {
    lemmas: await db.lemmas.count(),
    examples: await db.examples.count(),
    states: await db.srsStates.count(),
    reviews: await db.reviews.count(),
    categories: await db.categories.count(),
    tags: await db.tags.count(),
  };
}

describe('anteprima', () => {
  it('non scrive nulla', async () => {
    const before = await repo.db.events.count();
    const plan = await repo.previewHanziSrsImport(backup());
    expect(plan.counts.lemmasNew).toBe(16);
    expect(await counts()).toMatchObject({
      lemmas: 0,
      examples: 0,
      states: 0,
      reviews: 0,
    });
    expect(await repo.db.events.count()).toBe(before);
  });
});

describe('applyHanziSrsImport', () => {
  it('scrive lemmi, frasi, categorie, tag, stati, storico, impostazioni ed eventi', async () => {
    const plan = await repo.applyHanziSrsImport(backup());
    expect(await counts()).toEqual({
      lemmas: 16,
      examples: 7,
      states: 7,
      reviews: 28,
      categories: 5, // Scuola, Cibo, Natura, Persone, Animali
      tags: 3, // base, elementi, da-completare
    });
    expect(plan.counts.statesNew).toBe(7);

    const book = await repo.db.lemmas
      .where('legacyId')
      .equals('hanzisrs:dict:d1')
      .first();
    expect(book?.simplified).toBe('书');
    const details = await repo.getLemma(book!.id);
    expect(details?.category?.name).toBe('Scuola');
    expect(details?.tags.map((t) => t.name)).toEqual(['base']);

    // Un evento per lemma, frase e stato, più il riepilogo.
    const events = await repo.db.events.where('type').equals('import').toArray();
    expect(events).toHaveLength(16 + 7 + 7 + 1);
    const summary = events.find((e) => e.entityType === 'archive');
    expect(summary?.payload).toMatchObject({
      source: 'hanzi-srs',
      kinds: { s: 28, x: 2 },
    });

    expect((await repo.db.settings.get(SETTING_LEGACY_SETTINGS))?.value).toMatchObject({
      ret: 0.9,
      rate: 1,
    });
  });

  it('una seconda importazione dello stesso file non duplica nulla', async () => {
    await repo.applyHanziSrsImport(backup());
    const after1 = await counts();
    const again = await repo.previewHanziSrsImport(backup());
    expect(again.counts).toMatchObject({
      lemmasNew: 0,
      lemmasExisting: 16,
      examplesNew: 0,
      statesNew: 0,
      statesExisting: 7,
      reviewsNew: 0,
      reviewsExisting: 28,
    });
    await repo.applyHanziSrsImport(backup());
    expect(await counts()).toEqual(after1);
  });

  it('dopo ripassi e modifiche nella nuova app il legacyId resta e il nuovo import non crea conflitti', async () => {
    await repo.applyHanziSrsImport(backup());
    const book = (await repo.db.lemmas
      .where('legacyId')
      .equals('hanzisrs:dict:d1')
      .first())!;
    await repo.updateLemma(book.id, {
      simplified: '书',
      pinyin: 'shū',
      meaningsIt: ['libro', 'volume'],
      meaningsEn: [],
      partOfSpeech: 'noun',
      hskLevel: 1,
      notes: '',
      categoryId: null,
      tags: [],
    });
    const { state } = await repo.recordReview({
      lemmaId: book.id,
      competency: 'recognition',
      rating: 3,
      responseMs: 2000,
      sessionId: null,
    });
    expect(state.legacyId).toBe('hanzisrs:srs:c1');
    expect(state.reps).toBe(4); // il ripasso riparte dallo stato importato (reps 3)
    expect((await repo.db.lemmas.get(book.id))?.legacyId).toBe('hanzisrs:dict:d1');

    const again = await repo.previewHanziSrsImport(backup());
    expect(again.counts.lemmasNew).toBe(0);
    expect(again.counts.statesExisting).toBe(7);
    expect(again.issues.some((i) => i.kind === 'srsConflict')).toBe(false);
  });

  it('se la scrittura fallisce a metà non resta nulla (una sola transazione)', async () => {
    vi.spyOn(repo.db.reviews, 'bulkAdd').mockRejectedValueOnce(new Error('disco pieno'));
    await expect(repo.applyHanziSrsImport(backup())).rejects.toThrow('disco pieno');
    expect(await counts()).toEqual({
      lemmas: 0,
      examples: 0,
      states: 0,
      reviews: 0,
      categories: 0,
      tags: 0,
    });
    expect(await repo.db.events.where('type').equals('import').count()).toBe(0);
  });

  it('l’istantanea (export e backup) contiene i legacyId e il ripristino li conserva', async () => {
    await repo.applyHanziSrsImport(backup());
    const snap = await repo.snapshot({ includeMedia: false });
    expect(snap.data.lemmas.every((l) => l.legacyId?.startsWith('hanzisrs:'))).toBe(true);
    await repo.restoreSnapshot(snap, 'test');
    expect(await repo.db.reviews.where('legacyId').above('').count()).toBe(28);
  });

  it('le statistiche vedono i lemmi e gli stati importati', async () => {
    await repo.applyHanziSrsImport(backup());
    const data = await repo.loadStatsData(NOW);
    expect(data.lemmas).toHaveLength(16);
    expect(data.states).toHaveLength(7);
    expect(data.reviewTimestamps).toHaveLength(28);
  });
});
