// Test della lettura delle statistiche dal repository: finestre lette con gli indici e tempo di calcolo su molte risposte.
// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { LemmaInput, ReviewRecord, StudySession } from '../core/model';
import { computeStats } from '../core/stats';
import { HanziDb, SCHEMA_VERSION } from './db';
import { DexieArchiveRepository } from './dexieRepository';

const NOW = new Date(2026, 2, 11, 10, 0, 0);
const at = (dayOffset: number, h = 12, m = 0) =>
  new Date(2026, 2, 11 + dayOffset, h, m).toISOString();

const input = (simplified: string): LemmaInput => ({
  simplified,
  pinyin: 'shu1',
  meaningsIt: ['libro'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: 1,
  notes: '',
  categoryId: null,
  tags: [],
});

function review(i: number, lemmaId: string, answeredAt: string): ReviewRecord {
  return {
    id: `r-${i}`,
    lemmaId,
    competency: 'recognition',
    rating: ((i % 4) + 1) as 1 | 2 | 3 | 4,
    answeredAt,
    responseMs: 3000,
    sessionId: null,
    previousState: null,
  };
}

function session(i: number, startedAt: string, endedAt: string | null): StudySession {
  return {
    id: `s-${i}`,
    startedAt,
    endedAt,
    plannedCount: 5,
    completedCount: 5,
    mode: 'today',
  };
}

let n = 0;
const makeRepo = () =>
  new DexieArchiveRepository(new HanziDb(`test-stats-${++n}`), '0.4.0', () => NOW);

describe('loadStatsData', () => {
  it('legge le risposte dei 30 giorni, le sessioni dei 7 giorni e i timestamp di tutte le risposte', async () => {
    const repo = makeRepo();
    await repo.init();
    const l = await repo.createLemma(input('书'));
    await repo.db.reviews.bulkAdd([
      review(1, l.id, at(0, 9)),
      review(2, l.id, at(-29, 0, 0)),
      review(3, l.id, at(-30, 23, 59)), // fuori dai 30 giorni
      review(4, l.id, at(-90)), // molto vecchia
    ]);
    await repo.db.sessions.bulkAdd([
      session(1, at(-6, 0, 0), at(-6, 0, 20)),
      session(2, at(-7, 23, 59), at(-7, 23, 59)), // fuori dai 7 giorni
      session(3, at(0, 8), null),
    ]);
    const data = await repo.loadStatsData(NOW);
    expect(data.reviews.map((r) => r.id).sort()).toEqual(['r-1', 'r-2']);
    expect(data.reviewTimestamps).toHaveLength(4);
    expect(data.sessions.map((s) => s.id).sort()).toEqual(['s-1', 's-3']);
    expect(data.lemmas).toHaveLength(1);
  });

  it('archivio vuoto: nessun errore e statistiche a zero', async () => {
    const repo = makeRepo();
    await repo.init();
    const stats = computeStats(await repo.loadStatsData(NOW), NOW);
    expect(stats.lemmas.total).toBe(0);
    expect(stats.counts).toEqual({ today: 0, last7: 0, last30: 0 });
    expect(stats.streak).toBe(0);
  });

  it('non modifica lo schema né scrive eventi', async () => {
    const repo = makeRepo();
    await repo.init();
    await repo.createLemma(input('书'));
    const before = await repo.db.events.count();
    await repo.loadStatsData(NOW);
    expect(await repo.db.events.count()).toBe(before);
    expect(repo.db.verno).toBe(SCHEMA_VERSION);
  });

  it('con 20.000 risposte e 2.000 lemmi legge e calcola in meno di due secondi', async () => {
    const repo = makeRepo();
    await repo.init();
    const lemmaIds = Array.from({ length: 2000 }, (_, i) => `l-${i}`);
    const base = await repo.createLemma(input('书'));
    await repo.db.lemmas.bulkAdd(
      lemmaIds.map((id, i) => ({
        ...base,
        id,
        simplified: String.fromCodePoint(0x4e00 + i),
      })),
    );
    await repo.db.reviews.bulkAdd(
      Array.from({ length: 20_000 }, (_, i) =>
        review(i, lemmaIds[i % lemmaIds.length], at(-(i % 200), 8 + (i % 12), i % 60)),
      ),
    );
    await repo.search({ ...(await import('../core/search')).DEFAULT_SEARCH }); // riscalda la cache dei lemmi, come l'app
    const t0 = performance.now();
    const stats = computeStats(await repo.loadStatsData(NOW), NOW);
    const elapsed = performance.now() - t0;
    expect(stats.counts.last30).toBeGreaterThan(0);
    // Soglia larga: con i test in parallelo la macchina è carica e la misura oscilla; il test resta una guardia contro regressioni grosse.
    expect(elapsed).toBeLessThan(2000);
  });
});
