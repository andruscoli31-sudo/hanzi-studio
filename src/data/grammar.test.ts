// Test della grammatica nel repository (fase 7c): risposta atomica, cronologia con errori, backup e ripristino.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

let repo: DexieArchiveRepository;
let n = 0;

beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`test-grammar-${++n}`), '0.7.3');
  await repo.init();
});

const wrongOutcome = {
  steps: [
    { step: 'recognition' as const, answer: 'a', correct: true },
    { step: 'reorder' as const, answer: 'b', correct: false, category: 'order' as const },
  ],
  errors: ['order' as const],
};

describe('grammatica nel repository', () => {
  it('una risposta scrive stato, cronologia ed evento; gli stati dei lemmi non cambiano', async () => {
    const state = await repo.recordGrammarReview({
      structureId: 'bi',
      rating: 1,
      responseMs: 5000,
      outcome: wrongOutcome,
    });
    expect(state).toMatchObject({ structureId: 'bi', reps: 1, competency: 'grammar' });
    const history = await repo.listGrammarReviews('bi');
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ rating: 1, previousState: null });
    expect(history[0].outcome.errors).toEqual(['order']);
    const events = await repo.db.events.where('entityId').equals('bi').toArray();
    expect(events.map((e) => e.type)).toEqual(['grammar.answered']);
    expect(events[0].payload).toMatchObject({ errors: ['order'], rating: 1 });
    expect(await repo.db.srsStates.count()).toBe(0);
    expect(await repo.db.reviews.count()).toBe(0);

    await repo.recordGrammarReview({
      structureId: 'bi',
      rating: 3,
      responseMs: 1000,
      outcome: { steps: [], errors: [] },
    });
    const all = await repo.listGrammarReviews('bi');
    expect(all).toHaveLength(2);
    expect(all[0].previousState?.id).toBe(state.id);
    expect(await repo.listGrammarStates()).toHaveLength(1);
  });

  it('rifiuta strutture sconosciute e voti diversi da Again con errori', async () => {
    await expect(
      repo.recordGrammarReview({
        structureId: 'nessuna',
        rating: 3,
        responseMs: 0,
        outcome: { steps: [], errors: [] },
      }),
    ).rejects.toThrow();
    await expect(
      repo.recordGrammarReview({
        structureId: 'bi',
        rating: 3,
        responseMs: 0,
        outcome: wrongOutcome,
      }),
    ).rejects.toThrow();
    expect(await repo.listGrammarStates()).toHaveLength(0);
  });

  it('il backup contiene la grammatica; un backup senza grammatica lascia quella locale', async () => {
    await repo.recordGrammarReview({
      structureId: 'le',
      rating: 3,
      responseMs: 1,
      outcome: { steps: [], errors: [] },
    });
    const snap = await repo.exportJson();
    expect(snap.data.grammarStates).toHaveLength(1);
    expect(snap.data.grammarReviews).toHaveLength(1);

    const other = new DexieArchiveRepository(new HanziDb(`test-grammar-${++n}`), '0.7.3');
    await other.init();
    await other.restoreSnapshot(snap, 'test');
    expect((await other.listGrammarStates())[0].structureId).toBe('le');

    const old = { ...snap, formatVersion: 1 as const, data: { ...snap.data } };
    delete old.data.grammarStates;
    delete old.data.grammarReviews;
    await repo.restoreSnapshot(old, 'test');
    expect(await repo.listGrammarStates()).toHaveLength(1);
  });
});
