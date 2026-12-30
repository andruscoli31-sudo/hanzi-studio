// Obiettivi, mascotte e monete nell'archivio: accrediti una volta sola, mezzanotte, annullamenti, azzeramento, e nessuna scrittura sugli stati di ripasso.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import type { GoalInput } from '../core/pond/goals';
import type { GoalFacts, PondStore } from './pond';
import { EMPTY_LOOK, toggleItem, itemById } from '../core/pond/shop';
import type { Competency, LemmaInput, Rating } from '../core/model';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';
import { loadHskIndex } from './hskList';

let n = 0;
let clock = 0;
const now = () => new Date(clock);
/** Data e ora locali: il confine del giorno è la mezzanotte del dispositivo. */
const at = (day: number, hour: number, minute = 0) =>
  void (clock = new Date(2026, 11, day, hour, minute).getTime());

let db: HanziDb;
let repo: DexieArchiveRepository;
let pond: PondStore;

beforeEach(async () => {
  at(30, 9);
  db = new HanziDb(`pond-${++n}`);
  repo = new DexieArchiveRepository(db, '0.16.0', now);
  await repo.init();
  pond = repo.pond;
});

const input = (simplified: string): LemmaInput => ({
  simplified,
  pinyin: 'ma1',
  meaningsIt: [simplified],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  tags: [],
});
/** Le prime parole della lista vera, in archivio. */
async function addWords(count: number): Promise<string[]> {
  const index = await loadHskIndex();
  const list = [...index.byZh.values()].filter((e) => e.level === 1).slice(0, count);
  const ids: string[] = [];
  for (const e of list) ids.push((await repo.createLemma(input(e.zh))).id);
  return ids;
}
/** Stato consolidato messo a mano, come dopo settimane di ripassi. */
const consolidate = (ids: string[], stability = 20) =>
  db.srsStates.bulkPut(
    ids.map((id) => ({
      id: `s-${id}`,
      lemmaId: id,
      competency: 'recognition' as const,
      due: '2027-03-01T00:00:00.000Z',
      stability,
      difficulty: 5,
      reps: 4,
      lapses: 0,
      state: 2 as const,
      lastReview: '2026-12-01T00:00:00.000Z',
      paramsVersion: 'x',
      learningSteps: 0,
      scheduledDays: 20,
      elapsedDays: 0,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    })),
  );
const answer = (
  lemmaId: string,
  competency: Competency = 'recognition',
  rating: Rating = 3,
  roundId?: string,
) => {
  clock += 1000;
  return repo.recordReview({
    lemmaId,
    competency,
    rating,
    responseMs: 1000,
    sessionId: null,
    ...(roundId ? { roundId } : {}),
  });
};
/** Piano semplice: 2 parole nuove, un giro doppio, una struttura. */
const simple = async (facts: GoalFacts): Promise<GoalInput> => ({
  day: facts.day,
  due: 0,
  reviewed: facts.tally.reviewed,
  reviewLimit: 0,
  newWaiting: 2,
  introduced: facts.tally.introduced,
  newLimit: 10,
  metWords: 10,
  matching: true,
  competencies: [],
  available: { listening: 0, recall: 0, pinyin: 0, writing: 0, cloze: 0 },
  quality: facts.quality,
  previous: facts.previous,
  grammarReady: true,
  readingReady: false,
});
const grammar = () =>
  repo.recordGrammarReview({
    structureId: 'ba',
    rating: 3,
    responseMs: 1000,
    outcome: { steps: [], errors: [] },
  });
const balance = async () => (await pond.state())?.balance;

async function completeAll(ids: string[]) {
  await answer(ids[0]);
  await answer(ids[1]);
  await answer(ids[0], 'pinyin', 3, 'giro-1');
  await answer(ids[1], 'pinyin', 3, 'giro-2');
  await grammar();
}

describe('obiettivi', () => {
  it('il piano nasce una volta sola e resta fino a mezzanotte', async () => {
    const [a, b] = await Promise.all([pond.openGoals(simple), pond.openGoals(simple)]);
    expect(a).toEqual(b);
    expect(a.goals.map((g) => g.kind).sort()).toEqual([
      'grammar',
      'matching',
      'newWords',
    ]);
    at(30, 23, 59);
    expect((await pond.openGoals(simple)).createdAt).toBe(a.createdAt);
    at(31, 0, 1);
    const next = await pond.openGoals(simple);
    expect(next.id).toBe('2026-12-31');
    expect(await db.dailyPlans.count()).toBe(2);
  });

  it('un archivio vuoto non blocca il giorno con un piano vuoto', async () => {
    const empty = async (f: GoalFacts) => ({
      ...(await simple(f)),
      newWaiting: 0,
      metWords: 0,
      grammarReady: false,
    });
    expect((await pond.openGoals(empty)).goals).toEqual([]);
    expect(await db.dailyPlans.count()).toBe(0);
    expect(await pond.goals()).toBeNull();
  });

  it('il ripasso infinito non conta, nemmeno quando aggiorna lo stato', async () => {
    const ids = await addWords(2);
    await pond.openGoals(simple);
    const extra = {
      lemmaId: ids[0],
      competency: 'recognition' as const,
      rating: 3 as const,
      responseMs: 1,
      sessionId: null,
    };
    await repo.recordExtraReview(extra);
    await repo.recordReview({ ...extra, extra: true });
    const goals = (await pond.goals())!.goals;
    expect(goals.every((g) => g.value === 0)).toBe(true);
  });

  it('una lettura finita conta una volta, e scrive solo un evento', async () => {
    await pond.openGoals(async (f) => ({
      ...(await simple(f)),
      grammarReady: false,
      matching: false,
      newWaiting: 0,
      readingReady: true,
    }));
    await pond.markTextRead('t1');
    await pond.markTextRead('t1');
    expect((await pond.goals())!.goals).toEqual([
      { goal: { kind: 'reading', target: 1 }, value: 1, done: true },
    ]);
    expect([...(await pond.readTextIds())]).toEqual(['t1']);
  });
});

describe('monete', () => {
  it('regalo di benvenuto, poi 45 monete per i tre obiettivi, una volta sola', async () => {
    const ids = await addWords(2);
    await pond.activate({ level: 1 });
    await pond.activate({ level: 3 });
    expect(await balance()).toBe(100);
    await pond.openGoals(simple);
    await completeAll(ids);
    const [first] = await Promise.all([pond.settle(), pond.settle()]);
    expect(first.goals).toHaveLength(3);
    expect(first.moves.reduce((s, m) => s + m.amount, 0)).toBe(45);
    expect((await pond.settle()).moves).toEqual([]);
    expect(await balance()).toBe(145);
  });

  it('annullare una risposta non toglie monete e non permette di riaverle', async () => {
    const ids = await addWords(2);
    await pond.activate({ level: 1 });
    await pond.openGoals(simple);
    await answer(ids[0]);
    const { review } = await answer(ids[1]);
    await pond.settle();
    expect(await balance()).toBe(110);
    await repo.undoReview(review.id);
    await pond.settle();
    await answer(ids[1]);
    await pond.settle();
    expect(await balance()).toBe(110);
  });

  it('gli obiettivi di ieri si pagano oggi, quelli dell’altro ieri no', async () => {
    const ids = await addWords(2);
    await pond.activate({ level: 1 });
    await pond.openGoals(simple);
    await completeAll(ids);
    at(31, 8);
    expect((await pond.settle()).moves).toHaveLength(4);
    await pond.openGoals(simple);
    await answer(ids[0], 'recall', 3, 'g3');
    await answer(ids[1], 'recall', 3, 'g4');
    clock = new Date(2027, 0, 2, 8).getTime();
    expect((await pond.settle()).moves).toEqual([]);
  });

  it('prima dell’attivazione gli obiettivi si completano ma non danno monete', async () => {
    const ids = await addWords(2);
    await pond.openGoals(simple);
    await completeAll(ids);
    expect(await pond.settle()).toMatchObject({ moves: [] });
    expect((await pond.goals())!.goals.every((g) => g.done)).toBe(true);
    at(31, 9);
    await pond.activate({ level: 1 });
    expect((await pond.settle()).moves).toEqual([]);
  });

  it('sfide già complete prima dell’attivazione: niente; quelle completate dopo: 40', async () => {
    const ids = await addWords(60);
    const day = async (d: number, words: number) => {
      at(d, 9);
      // Risposte di ogni tipo: qualunque sfida della settimana sulle risposte si completa.
      for (const id of ids.slice(0, words))
        for (const c of ['recall', 'listening', 'writing', 'production'] as const)
          await answer(id, c, 3);
      for (let i = 0; i < words / 4; i++) await grammar();
    };
    await day(22, 30);
    at(23, 9);
    await pond.activate({ level: 1 });
    const before = (await pond.settle()).moves.filter((m) => m.kind === 'challenge');
    expect(before).toEqual([]);
    await day(29, 60);
    at(30, 9);
    const after = (await pond.settle()).moves.filter((m) => m.kind === 'challenge');
    expect(after.length).toBeGreaterThan(0);
    expect(after.length).toBeLessThanOrEqual(3);
    expect(
      after.every((m) => m.amount === 40 && m.id.startsWith('sfida:2026-12-28:')),
    ).toBe(true);
  });

  it('acquisto: saldo, doppioni, monete insufficienti, premi', async () => {
    await pond.activate({ level: 1 });
    await pond.buy('cappello_bambu');
    await expect(pond.buy('cappello_bambu')).rejects.toThrow('owned');
    await expect(pond.buy('fior_loto')).rejects.toThrow('coins');
    await expect(pond.buy('porta_drago')).rejects.toThrow('notForSale');
    await pond.setLook(toggleItem(EMPTY_LOOK, itemById('cappello_bambu')!));
    const s = (await pond.state())!;
    expect(s.balance).toBe(20);
    expect(s.look.head).toBe('cappello_bambu');
    expect(s.moves.map((m) => m.id).sort()).toEqual([
      'acquisto:cappello_bambu',
      'benvenuto',
    ]);
  });
});

describe('la carpa', () => {
  it('cresce con le parole consolidate dopo la nascita, e non regredisce', async () => {
    const ids = await addWords(140);
    await consolidate(ids.slice(0, 10));
    await pond.activate({ level: 1, name: '小鱼' });
    expect((await pond.state())!.current.baseline).toHaveLength(10);
    expect((await pond.settle()).forms).toEqual([]);
    await consolidate(ids);
    const grown = await pond.settle();
    expect(grown.forms).toEqual([{ generation: 1, form: 'carp' }]);
    expect(grown.moves.map((m) => m.id)).toEqual([
      'parole:25',
      'parole:50',
      'parole:75',
      'parole:100',
      'parole:125',
      'forma:1:carp',
    ]);
    const s = (await pond.state())!;
    expect(s.toCelebrate).toEqual({ generation: 1, form: 'carp' });
    await pond.celebrate(1, 'carp');
    await consolidate(ids, 1);
    await pond.settle();
    const after = (await pond.state())!;
    expect(after.progress).toMatchObject({ form: 'carp', best: 130 });
    expect(after.toCelebrate).toBeNull();
  });

  it('stirpe: da drago nasce un avannotto con un nuovo elenco di partenza', async () => {
    const index = await loadHskIndex();
    const total = [...index.byZh.values()].filter((e) => e.level === 1).length;
    const ids = await addWords(total);
    await pond.activate({ level: 1 });
    await expect(pond.hatch({ level: 2 })).rejects.toThrow();
    await consolidate(ids);
    await pond.settle();
    const dragon = (await pond.state())!;
    expect(dragon.progress.form).toBe('dragon');
    expect([...dragon.owned].sort()).toEqual(['cappello_primo', 'porta_drago']);
    await pond.hatch({ level: 2, name: '二' });
    await pond.settle();
    const s = (await pond.state())!;
    expect(s.generations).toHaveLength(2);
    expect(s.current).toMatchObject({ generation: 2, level: 2, best: 0, name: '二' });
    expect(s.current.baseline).toHaveLength(total);
    expect(s.owned.has('porta_drago')).toBe(true);
  }, 20_000);

  it('l’azzeramento del ripasso non tocca forme, monete e oggetti', async () => {
    const ids = await addWords(140);
    await pond.activate({ level: 1 });
    await pond.buy('cappello_bambu');
    await pond.openGoals(simple);
    await consolidate(ids);
    await completeAll(ids);
    const before = await db.coinMoves.count();
    await repo.resetSrs();
    await pond.settle();
    const s = (await pond.state())!;
    // Le monete maturate e non ancora scritte arrivano prima dell'azzeramento.
    expect(s.moves.length).toBeGreaterThan(before);
    expect(s.progress.form).toBe('carp');
    expect(s.owned.has('cappello_bambu')).toBe(true);
  });
});

describe('lo studio non cambia', () => {
  it('nessuna funzione nuova scrive stati di ripasso, risposte o padronanza', async () => {
    const ids = await addWords(140);
    await consolidate(ids);
    await completeAll(ids);
    const study = [
      'srsStates',
      'reviews',
      'grammarStates',
      'grammarReviews',
      'sessions',
      'days',
      'lemmas',
    ];
    const copy = async () =>
      JSON.stringify(await Promise.all(study.map((t) => db.table(t).toArray())));
    const before = await copy();
    // Oltre al confronto: ogni scrittura su queste tabelle è un errore.
    for (const t of study) {
      const stop = () => {
        throw new Error(`scrittura su ${t}`);
      };
      db.table(t).hook('creating', stop);
      db.table(t).hook('updating', stop);
      db.table(t).hook('deleting', stop);
    }
    await pond.openGoals(simple);
    await pond.markTextRead('t');
    await pond.activate({ level: 1 });
    await pond.rename('Nuovo');
    await pond.setLevel(3);
    await pond.settle();
    await pond.buy('cappello_bambu');
    await pond.setLook(EMPTY_LOOK);
    await pond.celebrate(1, 'carp');
    await pond.goals();
    await pond.state();
    expect(await copy()).toBe(before);
  });

  it('le tabelle entrano in backup e ripristino', async () => {
    await pond.activate({ level: 1 });
    await pond.buy('cappello_bambu');
    await pond.openGoals(simple);
    const snapshot = await repo.snapshot({ includeMedia: false });
    expect(snapshot.counts).toMatchObject({ mascots: 1, coinMoves: 2, dailyPlans: 1 });
    const other = new DexieArchiveRepository(new HanziDb(`pond-${++n}`), '0.16.0', now);
    await other.init();
    await other.restoreSnapshot(snapshot, 'prova');
    expect((await other.pond.state())!.balance).toBe(20);
    expect((await other.pond.goals())!.plan.goals).toHaveLength(3);
  });
});
