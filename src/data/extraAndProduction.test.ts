// Test della fase 6 nel repository: revisioni extra (decisione A), annullamento, limite del giorno, contestazioni e statistiche.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

let repo: DexieArchiveRepository;
let n = 0;
let clock = new Date('2026-03-10T10:00:00.000Z');

beforeEach(async () => {
  clock = new Date('2026-03-10T10:00:00.000Z');
  repo = new DexieArchiveRepository(
    new HanziDb(`test-extra-${++n}`),
    '0.7.0',
    () => clock,
  );
  await repo.init();
});

const lemma = (simplified = '学生') =>
  repo.createLemma({
    simplified,
    pinyin: 'xue2sheng1',
    meaningsIt: ['studente'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    tags: [],
  });

describe('revisioni extra (decisione A)', () => {
  it('di default scrivono solo l’evento review.extra: stato e risposte invariati', async () => {
    const l = await lemma();
    await repo.recordReview({
      lemmaId: l.id,
      competency: 'recognition',
      rating: 3,
      responseMs: 1000,
      sessionId: null,
    });
    const before = await repo.db.srsStates.toArray();
    const reviews = await repo.db.reviews.count();
    const { eventId } = await repo.recordExtraReview({
      lemmaId: l.id,
      competency: 'recognition',
      rating: 1,
      responseMs: 2000,
      sessionId: null,
    });
    expect(await repo.db.srsStates.toArray()).toEqual(before);
    expect(await repo.db.reviews.count()).toBe(reviews);
    const ev = await repo.db.events.get(eventId);
    expect(ev?.type).toBe('review.extra');
    expect(ev?.payload).toMatchObject({
      competency: 'recognition',
      rating: 1,
      responseMs: 2000,
      updatesState: false,
    });
    expect(ev?.createdAt).toBe(clock.toISOString());
  });

  it('con l’impostazione attiva passano dal ripasso regolare e lo segnano come extra', async () => {
    const l = await lemma();
    await repo.recordReview({
      lemmaId: l.id,
      competency: 'recognition',
      rating: 3,
      responseMs: 1000,
      sessionId: null,
      extra: true,
    });
    expect(await repo.db.reviews.count()).toBe(1);
    const extra = await repo.db.events.where('type').equals('review.extra').toArray();
    expect(extra).toHaveLength(1);
    expect(extra[0].payload).toMatchObject({ updatesState: true });
  });

  it('l’annullamento aggiunge review.extra.undone e il conteggio del giorno scende', async () => {
    const l = await lemma();
    const input = {
      lemmaId: l.id,
      competency: 'recognition' as const,
      rating: 3 as const,
      responseMs: 1,
      sessionId: null,
    };
    const { eventId } = await repo.recordExtraReview(input);
    await repo.recordExtraReview(input);
    expect(await repo.countExtraToday(clock)).toBe(2);
    await repo.undoExtraReview(eventId);
    expect(await repo.countExtraToday(clock)).toBe(1);
    expect(await repo.db.events.where('type').equals('review.extra').count()).toBe(2);
    expect(await repo.db.events.where('type').equals('review.extra.undone').count()).toBe(
      1,
    );
    const stats = await repo.loadStatsData(clock);
    expect(stats.extra).toHaveLength(1);
  });

  it('il conteggio riparte il giorno dopo', async () => {
    const l = await lemma();
    await repo.recordExtraReview({
      lemmaId: l.id,
      competency: 'recognition',
      rating: 3,
      responseMs: 1,
      sessionId: null,
    });
    clock = new Date('2026-03-11T10:00:00.000Z');
    expect(await repo.countExtraToday(clock)).toBe(0);
  });
});

describe('contestazione della produzione', () => {
  it('registra l’evento e aggiunge la risposta alle alternative del lemma', async () => {
    const l = await lemma();
    await repo.contestProduction({
      lemmaId: l.id,
      kind: 'fromMeaning',
      answer: ' 学员 ',
      exampleId: null,
    });
    expect((await repo.getLemma(l.id))?.lemma.acceptedAnswers).toEqual(['学员']);
    const ev = await repo.db.events.where('type').equals('production.contest').toArray();
    expect(ev).toHaveLength(1);
    expect(ev[0].payload).toMatchObject({ answer: '学员', kind: 'fromMeaning' });
    expect((await repo.loadStatsData(clock)).contests).toHaveLength(1);
  });

  it('per la traduzione aggiunge la risposta alle alternative della frase', async () => {
    const l = await lemma();
    const ex = await repo.addExample({
      lemmaIds: [l.id],
      chinese: '我是学生',
      pinyin: '',
      translationIt: 'Sono uno studente',
    });
    await repo.contestProduction({
      lemmaId: l.id,
      kind: 'translate',
      answer: '我是一个学生',
      exampleId: ex.id,
    });
    expect((await repo.db.examples.get(ex.id))?.acceptedAnswers).toEqual([
      '我是一个学生',
    ]);
    expect((await repo.getLemma(l.id))?.lemma.acceptedAnswers).toBeUndefined();
  });

  it('salva l’esito della produzione nella risposta', async () => {
    const l = await lemma();
    const { review } = await repo.recordReview({
      lemmaId: l.id,
      competency: 'production',
      rating: 1,
      responseMs: 5,
      sessionId: null,
      production: {
        kind: 'fromMeaning',
        answer: '老师',
        verdict: 'wrong',
        errorKind: 'meaning',
        reason: 'otherWord',
      },
    });
    expect((await repo.db.reviews.get(review.id))?.production?.errorKind).toBe('meaning');
  });
});
