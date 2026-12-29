// Test dei dati del resoconto letti dal repository: fonte dell'audio, ripasso infinito e nessun dato personale nel testo finale.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { buildDailyReport } from '../core/dailyReport';
import { reportMarkdown } from '../core/dailyReportMarkdown';
import type { LemmaInput } from '../core/model';
import { fakeOptions } from '../test/resoconto';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

const NOW = '2026-03-09T12:00:00.000Z';
const input = (simplified: string): LemmaInput => ({
  simplified,
  pinyin: 'shu1',
  meaningsIt: ['libro'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: 1,
  notes: 'NOTA-PRIVATA',
  categoryId: null,
  tags: ['TAG-PRIVATO'],
});

let repo: DexieArchiveRepository;
let n = 0;
beforeEach(async () => {
  repo = new DexieArchiveRepository(
    new HanziDb(`test-resoconto-${++n}`),
    '0.10.1',
    () => new Date(NOW),
  );
  await repo.init();
});

describe('loadDailyReportData', () => {
  it('conta la fonte dell’audio e tiene separato il ripasso infinito', async () => {
    const l = await repo.createLemma(input('书'));
    const base = { lemmaId: l.id, responseMs: 3000, sessionId: null };
    await repo.recordReview({
      ...base,
      competency: 'listening',
      rating: 3,
      audioSource: 'imported',
    });
    await repo.recordReview({ ...base, competency: 'listening', rating: 1 });
    await repo.recordExtraReview({
      ...base,
      competency: 'listening',
      rating: 1,
      audioSource: 'tts',
    });

    expect((await repo.db.reviews.toArray()).map((r) => r.audioSource).sort()).toEqual([
      'imported',
      undefined,
    ]);
    const answered = (await repo.listEvents(l.id)).filter(
      (e) => e.type === 'review.answered',
    );
    expect(answered.some((e) => 'audioSource' in (e.payload as object))).toBe(true);

    const report = buildDailyReport(await repo.loadDailyReportData(), fakeOptions(NOW));
    expect(report.today.outcomes.answers).toBe(2);
    expect(report.today.listeningBySource).toEqual({
      imported: 1,
      recorded: 0,
      tts: 0,
      unknown: 1,
    });
    expect(report.extraReview.today.answers).toBe(1);
    expect(report.extraReview.today.listeningBySource).toEqual({
      imported: 0,
      recorded: 0,
      tts: 1,
      unknown: 0,
    });
  });

  it('note, tag, testi del lettore, id e dispositivo non arrivano nel resoconto', async () => {
    const l = await repo.createLemma(input('书'));
    await repo.recordReview({
      lemmaId: l.id,
      competency: 'recognition',
      rating: 1,
      responseMs: 3000,
      sessionId: null,
    });
    const md = reportMarkdown(
      buildDailyReport(await repo.loadDailyReportData(), fakeOptions(NOW)),
    );
    expect(md).toContain('书');
    expect(md).not.toMatch(/PRIVAT/);
    expect(md).not.toContain(l.id);
    const [event] = await repo.db.events.toArray();
    expect(event.deviceId).toBeTruthy();
    expect(md).not.toContain(event.deviceId);
  });

  it('archivio vuoto: il resoconto si crea lo stesso', async () => {
    const report = buildDailyReport(await repo.loadDailyReportData(), fakeOptions(NOW));
    expect(report.today.outcomes.answers).toBe(0);
    expect(report.today.outcomes.retention).toBeNull();
  });
});
