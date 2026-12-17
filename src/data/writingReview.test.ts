// Test della competenza scrittura nel repository: esito salvato nella risposta (senza tratti), stato separato, annullamento.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import type { WritingOutcome } from '../core/handwriting';
import { HanziDb, SCHEMA_V4, SCHEMA_V5 } from './db';
import { DexieArchiveRepository } from './dexieRepository';

let repo: DexieArchiveRepository;
let n = 0;
const clock = new Date('2026-03-10T10:00:00.000Z');

beforeEach(async () => {
  repo = new DexieArchiveRepository(
    new HanziDb(`test-writing-${++n}`),
    '0.6.0',
    () => clock,
  );
  await repo.init();
});

const outcome = (over: Partial<WritingOutcome> = {}): WritingOutcome => ({
  chars: [
    {
      char: '十',
      strokeCount: 2,
      completed: true,
      order: 1,
      direction: 0,
      shape: 0,
      hints: 0,
    },
  ],
  correct: false,
  graphicError: true,
  candidates: [['十', '干', '土']],
  recognitionMs: 4.2,
  ...over,
});

const lemma = () =>
  repo.createLemma({
    simplified: '十',
    pinyin: 'shi2',
    meaningsIt: ['dieci'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    tags: [],
  });

describe('competenza scrittura', () => {
  it('la scrittura non ha aggiunto indici: la v5 ha gli stessi della v4', () => {
    expect(SCHEMA_V5).toEqual(SCHEMA_V4);
  });

  it('salva l’esito (errore di ordine) nella risposta, con uno stato separato per la scrittura', async () => {
    const l = await lemma();
    await repo.recordReview({
      lemmaId: l.id,
      competency: 'recognition',
      rating: 3,
      responseMs: 2000,
      sessionId: null,
    });
    const { review, state } = await repo.recordReview({
      lemmaId: l.id,
      competency: 'writing',
      rating: 1,
      responseMs: 9000,
      sessionId: null,
      writing: outcome(),
    });
    expect(state.competency).toBe('writing');
    expect(state.lapses + state.reps).toBeGreaterThan(0);
    const saved = await repo.db.reviews.get(review.id);
    expect(saved?.writing).toEqual(outcome());
    // Nessun tratto disegnato nei dati salvati: solo conteggi e candidati.
    expect(JSON.stringify(saved)).not.toMatch(/points|path/i);
    expect(await repo.db.srsStates.count()).toBe(2);
    const ev = (await repo.listEvents(l.id)).find(
      (e) =>
        e.type === 'review.answered' &&
        (e.payload as { competency: string }).competency === 'writing',
    );
    expect(ev?.payload).toMatchObject({
      writing: { correct: false, graphicError: true },
    });
  });

  it('l’esito di scrittura su un’altra competenza viene ignorato', async () => {
    const l = await lemma();
    const { review } = await repo.recordReview({
      lemmaId: l.id,
      competency: 'recall',
      rating: 3,
      responseMs: 2000,
      sessionId: null,
      writing: outcome(),
    });
    expect((await repo.db.reviews.get(review.id))?.writing).toBeUndefined();
  });

  it('annullare la risposta di scrittura toglie riga e stato, e scrive review.undone', async () => {
    const l = await lemma();
    const { review } = await repo.recordReview({
      lemmaId: l.id,
      competency: 'writing',
      rating: 3,
      responseMs: 5000,
      sessionId: null,
      writing: outcome({ correct: true, graphicError: false }),
    });
    await repo.undoReview(review.id);
    expect(await repo.db.reviews.count()).toBe(0);
    expect(await repo.db.srsStates.count()).toBe(0);
    expect((await repo.listEvents(l.id)).map((e) => e.type)).toContain('review.undone');
  });
});
