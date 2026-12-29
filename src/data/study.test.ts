// Test del ripasso nel repository: risposta atomica con evento, annullamento esatto, reset, backup e ripristino.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import type { LemmaInput } from '../core/model';
import { buildSessionPlan } from '../core/studyQueue';
import { HanziDb, SCHEMA_VERSION } from './db';
import { DexieArchiveRepository } from './dexieRepository';

const input = (simplified: string, over: Partial<LemmaInput> = {}): LemmaInput => ({
  simplified,
  pinyin: 'shu1',
  meaningsIt: ['libro'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: 1,
  notes: '',
  categoryId: null,
  tags: [],
  ...over,
});

let clock = new Date('2026-03-10T10:00:00.000Z');
const tick = (minutes: number) => (clock = new Date(clock.getTime() + minutes * 60_000));
let repo: DexieArchiveRepository;
let n = 0;

beforeEach(async () => {
  clock = new Date('2026-03-10T10:00:00.000Z');
  repo = new DexieArchiveRepository(
    new HanziDb(`test-study-${++n}`),
    '0.3.0',
    () => clock,
  );
  await repo.init();
});

const answer = (
  lemmaId: string,
  competency: 'recognition' | 'recall' = 'recognition',
  rating: 1 | 2 | 3 | 4 = 3,
  sessionId: string | null = null,
) => repo.recordReview({ lemmaId, competency, rating, responseMs: 5000, sessionId });

describe('recordReview', () => {
  it('crea stato, storico ed evento nella stessa operazione', async () => {
    const l = await repo.createLemma(input('书'));
    const session = await repo.startSession('today', 5);
    const { review, state } = await answer(l.id, 'recognition', 3, session.id);
    expect(review.previousState).toBeNull();
    expect(state).toMatchObject({ lemmaId: l.id, competency: 'recognition', reps: 1 });
    const db = repo.db;
    expect(await db.srsStates.count()).toBe(1);
    expect(await db.reviews.count()).toBe(1);
    const events = (await repo.listEvents(l.id)).map((e) => e.type);
    expect(events).toContain('review.answered');
    const ev = (await repo.listEvents(l.id)).find((e) => e.type === 'review.answered')!;
    expect(ev.payload).toMatchObject({ reviewId: review.id, rating: 3, first: true });
    expect((await db.sessions.get(session.id))?.completedCount).toBe(1);
  });

  it('se la scrittura fallisce a metà non resta nulla (transazione unica)', async () => {
    const l = await repo.createLemma(input('书'));
    await answer(l.id);
    const before = {
      states: await repo.db.srsStates.toArray(),
      reviews: await repo.db.reviews.count(),
      events: await repo.db.events.count(),
    };
    // Un evento con lo stesso id fa fallire l'ultima scrittura della transazione.
    const real = repo.db.events.add.bind(repo.db.events);
    repo.db.events.add = (() => Promise.reject(new Error('guasto'))) as never;
    tick(5);
    await expect(answer(l.id)).rejects.toThrow();
    repo.db.events.add = real;
    expect(await repo.db.srsStates.toArray()).toEqual(before.states);
    expect(await repo.db.reviews.count()).toBe(before.reviews);
    expect(await repo.db.events.count()).toBe(before.events);
  });

  it('uno stato separato per ogni modalità dello stesso lemma', async () => {
    const l = await repo.createLemma(input('书'));
    await answer(l.id, 'recognition', 4);
    await answer(l.id, 'recall', 1);
    const states = await repo.db.srsStates.toArray();
    expect(states.map((s) => s.competency).sort()).toEqual(['recall', 'recognition']);
    expect(states.find((s) => s.competency === 'recognition')!.stability).toBeGreaterThan(
      states.find((s) => s.competency === 'recall')!.stability,
    );
  });

  it('rifiuta valutazioni, modalità e lemmi non validi', async () => {
    const l = await repo.createLemma(input('书'));
    await expect(answer(l.id, 'recognition', 5 as never)).rejects.toThrow();
    await expect(answer(l.id, 'scrittura' as never)).rejects.toThrow();
    await expect(answer('inesistente')).rejects.toThrow('Lemma non trovato');
    expect(await repo.db.srsStates.count()).toBe(0);
  });

  it('avvisa chi ascolta (backup) a ogni risposta', async () => {
    const l = await repo.createLemma(input('书'));
    let calls = 0;
    repo.subscribe(() => calls++);
    await answer(l.id);
    expect(calls).toBe(1);
  });
});

describe('undoReview', () => {
  it('ripristina esattamente lo stato precedente e cancella la riga dello storico', async () => {
    const l = await repo.createLemma(input('书'));
    await answer(l.id, 'recognition', 3);
    const before = (await repo.db.srsStates.toArray())[0];
    tick(60 * 24 * 3);
    const { review } = await answer(l.id, 'recognition', 1);
    expect((await repo.db.srsStates.toArray())[0]).not.toEqual(before);
    await repo.undoReview(review.id);
    expect(await repo.db.srsStates.toArray()).toEqual([before]); // identico, campo per campo
    expect(await repo.db.reviews.get(review.id)).toBeUndefined();
    const types = (await repo.listEvents(l.id)).map((e) => e.type);
    expect(types).toContain('review.undone');
    expect(types.filter((t) => t === 'review.answered')).toHaveLength(2); // il log non perde nulla
  });

  it('annullare la prima risposta elimina lo stato: il lemma torna nuovo', async () => {
    const l = await repo.createLemma(input('书'));
    const { review } = await answer(l.id);
    await repo.undoReview(review.id);
    expect(await repo.db.srsStates.count()).toBe(0);
    const data = await repo.loadStudyData(clock);
    const plan = buildSessionPlan(data, {
      now: clock,
      newPerDay: 10,
      sessionMinutes: 15,
      enabled: ['recognition'],
    });
    expect(plan.items.map((i) => i.bucket)).toEqual(['new']);
    expect(plan.introducedToday).toBe(0);
  });

  it('si può annullare solo l’ultima risposta della modalità, e la sessione torna indietro di uno', async () => {
    const l = await repo.createLemma(input('书'));
    const session = await repo.startSession('today', 3);
    const first = await answer(l.id, 'recognition', 3, session.id);
    tick(60 * 24 * 2);
    const second = await answer(l.id, 'recognition', 3, session.id);
    await expect(repo.undoReview(first.review.id)).rejects.toThrow(/ultima risposta/);
    await repo.undoReview(second.review.id);
    await repo.undoReview(first.review.id); // ora è l'ultima
    expect(await repo.db.srsStates.count()).toBe(0);
    expect((await repo.db.sessions.get(session.id))?.completedCount).toBe(0);
    await expect(repo.undoReview('inesistente')).rejects.toThrow('non trovata');
  });
});

describe('sessioni e conteggi di oggi', () => {
  it('conta le carte viste oggi e le sessioni concluse con risposte', async () => {
    const l = await repo.createLemma(input('书'));
    const s1 = await repo.startSession('today', 2);
    await answer(l.id, 'recognition', 3, s1.id);
    await answer(l.id, 'recall', 3, s1.id);
    await repo.finishSession(s1.id);
    const s2 = await repo.startSession('train', 1);
    await repo.finishSession(s2.id); // senza risposte: non conta
    const s3 = await repo.startSession('today', 1); // mai conclusa
    expect(s3.endedAt).toBeNull();
    expect(await repo.getTodayStats(clock)).toEqual({
      cardsSeen: 2,
      sessionsCompleted: 1,
    });
    tick(60 * 24); // il giorno dopo
    expect(await repo.getTodayStats(clock)).toEqual({
      cardsSeen: 0,
      sessionsCompleted: 0,
    });
    expect((await repo.finishSession(s1.id))?.endedAt).toBeTruthy(); // si può richiamare
  });
});

describe('loadStudyData', () => {
  it('riconosce frasi utili, audio personali e non carica i file audio', async () => {
    const a = await repo.createLemma(input('喜欢'));
    const b = await repo.createLemma(input('书'));
    await repo.addExample({
      lemmaIds: [a.id],
      chinese: '我喜欢你',
      pinyin: '',
      translationIt: 'Mi piaci',
    });
    await repo.addExample({
      lemmaIds: [b.id],
      chinese: '我爱你',
      pinyin: '',
      translationIt: 'Ti amo',
    });
    await repo.addAudio(b.id, {
      name: 'a.mp3',
      type: 'audio/mpeg',
      size: 3,
      blob: new Blob(['abc']),
      meta: { source: 'mia registrazione', license: 'own' },
    });
    const data = await repo.loadStudyData(clock);
    expect([...data.clozeLemmaIds]).toEqual([a.id]); // la frase di "书" non contiene la parola
    expect([...data.audioLemmaIds]).toEqual([b.id]);
    expect(data.lemmas).toHaveLength(2);
  });

  it('esclude i lemmi archiviati e unisce le risposte recenti senza duplicati', async () => {
    const a = await repo.createLemma(input('书'));
    const b = await repo.createLemma(input('你好', { pinyin: 'ni3hao3' }));
    await answer(a.id);
    await repo.setArchived(b.id, true);
    const data = await repo.loadStudyData(clock);
    expect(data.lemmas.map((l) => l.id)).toEqual([a.id]);
    expect(data.reviews).toHaveLength(1);
  });

  it('un lemma eliminato definitivamente porta via stati e storico, non gli eventi', async () => {
    const a = await repo.createLemma(input('书'));
    await answer(a.id);
    await repo.setArchived(a.id, true);
    await repo.purgeArchived();
    expect(await repo.db.srsStates.count()).toBe(0);
    expect(await repo.db.reviews.count()).toBe(0);
    expect((await repo.listEvents(a.id)).map((e) => e.type)).toContain('review.answered');
  });
});

describe('resetSrs', () => {
  it('azzera solo stati e storico, lascia l’archivio e scrive l’evento', async () => {
    const l = await repo.createLemma(input('书'));
    await answer(l.id, 'recognition');
    await answer(l.id, 'recall');
    const eventsBefore = await repo.db.events.count();
    const result = await repo.resetSrs();
    expect(result).toEqual({ states: 2, reviews: 2 });
    expect(await repo.db.srsStates.count()).toBe(0);
    expect(await repo.db.reviews.count()).toBe(0);
    expect(await repo.db.lemmas.count()).toBe(1);
    expect(await repo.db.events.count()).toBe(eventsBefore + 1); // nessun evento cancellato
    const reset = (await repo.db.events.where('type').equals('srs.reset').toArray())[0];
    expect(reset.payload).toEqual({ states: 2, reviews: 2 });
  });
});

describe('backup e ripristino con il ripasso', () => {
  it('l’istantanea contiene stati, storico e sessioni e il ripristino li rimette', async () => {
    const l = await repo.createLemma(input('书'));
    const s = await repo.startSession('today', 1);
    await answer(l.id, 'recognition', 3, s.id);
    const snap = await repo.snapshot({ includeMedia: false });
    expect(snap.schemaVersion).toBe(SCHEMA_VERSION);
    expect(snap.data.srsStates).toHaveLength(1);
    expect(snap.data.reviews).toHaveLength(1);
    expect(snap.data.sessions).toHaveLength(1);
    // export JSON = stessa istantanea con i media
    const exported = await repo.exportJson();
    expect(exported.data.srsStates).toHaveLength(1);

    await repo.resetSrs();
    expect(await repo.db.srsStates.count()).toBe(0);
    await repo.restoreSnapshot(JSON.parse(JSON.stringify(snap)), 'prova');
    expect(await repo.db.srsStates.toArray()).toEqual(snap.data.srsStates);
    expect(await repo.db.reviews.toArray()).toEqual(snap.data.reviews);
    expect(await repo.db.sessions.count()).toBe(1);
  });

  it('un backup vecchio senza ripasso lascia intatto quello locale', async () => {
    const l = await repo.createLemma(input('书'));
    const old = await repo.snapshot({ includeMedia: false });
    old.formatVersion = 1;
    delete old.data.srsStates;
    delete old.data.reviews;
    delete old.data.sessions;
    await answer(l.id);
    await repo.restoreSnapshot(old, 'vecchio');
    expect(await repo.db.srsStates.count()).toBe(1);
    expect(await repo.db.reviews.count()).toBe(1);
  });
});

describe('parola confusa', () => {
  it('si segna su una risposta già data senza cambiare voto e stato, con un evento', async () => {
    const a = await repo.createLemma(input('买', { pinyin: 'mai3' }));
    const b = await repo.createLemma(input('卖', { pinyin: 'mai4' }));
    const { review, state } = await answer(a.id, 'recognition', 1);
    await repo.setConfusion(review.id, b.id);
    expect(await repo.db.reviews.get(review.id)).toEqual({
      ...review,
      confusedWith: b.id,
    });
    expect(await repo.db.srsStates.get(state.id)).toEqual(state);
    expect(await repo.confusionPairs()).toMatchObject([{ count: 1 }]);
    const ev = (await repo.listEvents(a.id)).find((e) => e.type === 'review.confused');
    expect(ev?.payload).toEqual({
      reviewId: review.id,
      confusedWith: b.id,
      previous: null,
    });
    await repo.setConfusion(review.id, null);
    expect(await repo.confusionPairs()).toEqual([]);
  });

  it('due parole con un carattere in comune non stanno vicine nella sessione', async () => {
    const words = ['天气', '天空', '老师', '水果', '电影', '朋友', '医院', '书店'];
    for (const [i, w] of words.entries()) {
      const l = await repo.createLemma(
        input(w, { pinyin: 'ma1 ma1', meaningsIt: [`senso ${i}`] }),
      );
      await answer(l.id);
    }
    tick(60 * 24 * 40);
    const plan = buildSessionPlan(await repo.loadStudyData(clock), {
      now: clock,
      newPerDay: 0,
      sessionMinutes: 30,
      enabled: ['recognition'],
    });
    const lemmas = new Map(
      (await repo.loadStudyData(clock)).lemmas.map((l) => [l.id, l]),
    );
    const order = plan.items.map((x) => lemmas.get(x.lemmaId)!.simplified);
    expect(order).toHaveLength(8);
    expect(Math.abs(order.indexOf('天气') - order.indexOf('天空'))).toBeGreaterThan(5);
  });
});
