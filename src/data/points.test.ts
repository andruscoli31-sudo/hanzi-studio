// Test dei punti nell'archivio: riga del giorno, parola nuova, annullamento, cambio di giorno, obiettivo, azzeramento, stati FSRS intatti.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { readTutorImport } from '../core/activityImport';
import { sumPoints } from '../core/points';
import { TUTOR_EXAMPLE } from '../core/tutorPrompt';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';
import type { LemmaInput, Rating } from '../core/model';

let clock: Date;
let db: HanziDb;
let repo: DexieArchiveRepository;
let n = 0;

const lemma = (simplified: string, pinyin: string): LemmaInput =>
  ({
    simplified,
    pinyin,
    meaningsIt: ['x'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    tags: [],
  }) as unknown as LemmaInput;
const answer = async (lemmaId: string, rating: Rating = 3) => {
  clock = new Date(clock.getTime() + 10_000);
  return repo.recordReview({
    lemmaId,
    competency: 'recognition',
    rating,
    responseMs: 1000,
    sessionId: null,
  });
};

beforeEach(async () => {
  clock = new Date(2026, 2, 10, 9);
  db = new HanziDb(`test-punti-${++n}`);
  repo = new DexieArchiveRepository(db, 'x', () => clock);
  await repo.init();
});

describe('punti del giorno', () => {
  it('parola nuova, annullamento e nuovo giorno', async () => {
    const book = await repo.createLemma(lemma('书', 'shū'));
    await repo.openDay();
    const { review } = await answer(book.id);
    expect((await repo.getPointsToday()).total).toBe(3);
    await repo.undoReview(review.id);
    expect((await repo.getPointsToday()).total).toBe(0);
    await answer(book.id, 1);

    clock = new Date(2026, 2, 11, 9);
    const day = await repo.openDay();
    expect(day).toMatchObject({ id: '2026-03-11', dueAtStart: 1, goal: 100 });
    expect((await repo.getPointsToday()).total).toBe(0);
    await answer(book.id);
    // Seconda risposta della parola: non è più nuova.
    expect((await repo.getPointsToday()).total).toBe(1);
    const history = await repo.loadPointsHistory();
    expect(history.byDay.get('2026-03-10')).toBe(3);
    expect(history.days.map((d) => d.points)).toEqual([3, null]);
  });

  it('i giorni di studio di prima entrano nella collezione, una volta e senza togliere quelli veri', async () => {
    const book = await repo.createLemma(lemma('书', 'shū'));
    await answer(book.id);
    clock = new Date(2026, 2, 11, 9);
    await answer(book.id);
    clock = new Date(2026, 2, 13, 9);
    await repo.openDay();
    const days = await db.days.toArray();
    expect(days.map((d) => [d.id, d.points, d.dueAtStart])).toEqual([
      ['2026-03-10', 1, null],
      ['2026-03-11', 1, null],
      ['2026-03-13', null, 0],
    ]);
    // Cambiare l'obiettivo non cambia i giorni passati.
    await repo.setPointsGoal(300);
    clock = new Date(2026, 2, 14, 9);
    await repo.openDay();
    expect((await db.days.get('2026-03-10'))!.goal).toBe(100);
  });

  it('le scadute del mattino restano quelle anche dopo aver ripassato', async () => {
    const book = await repo.createLemma(lemma('书', 'shū'));
    await answer(book.id, 1);
    clock = new Date(2026, 2, 12, 9);
    await answer(book.id);
    // La riga si apre dopo la risposta: la carta era scaduta e conta lo stesso.
    expect((await repo.openDay()).dueAtStart).toBe(1);
    clock = new Date(2026, 2, 12, 20);
    expect((await repo.openDay()).createdAt).toBe(
      (await db.days.get('2026-03-12'))!.createdAt,
    );
    // Più il giorno della prima risposta, recuperato dallo storico.
    expect((await db.days.toArray()).map((d) => d.id)).toEqual([
      '2026-03-10',
      '2026-03-12',
    ]);
  });

  it('aprire il giorno due volte insieme crea una riga sola', async () => {
    const [a, b] = await Promise.all([repo.openDay(), repo.openDay()]);
    expect(a).toEqual(b);
  });

  it('un’attività dà punti solo quando è completata, una volta', async () => {
    const { activities } = readTutorImport(JSON.stringify(TUTOR_EXAMPLE));
    await repo.importActivities(activities);
    const { id, questions } = activities[0];
    await repo.setActivityStep(id, 1, 0);
    expect((await repo.getPointsToday()).total).toBe(0);
    await repo.setActivityStep(id, questions.length + 1, 0);
    const first = (await repo.getPointsToday()).total;
    expect(first).toBeGreaterThanOrEqual(10);
    await repo.setActivityStep(id, questions.length + 1, 0);
    await repo.importActivities(activities);
    expect((await repo.getPointsToday()).total).toBe(first);
  });

  it('obiettivo e visibilità; azzerare il ripasso non toglie i punti fatti', async () => {
    const book = await repo.createLemma(lemma('书', 'shū'));
    await repo.openDay();
    await answer(book.id);
    await repo.setPointsGoal(150);
    await repo.setPointsShown(false);
    expect(await repo.getPointsToday()).toMatchObject({ goal: 150, shown: false });
    await repo.resetSrs();
    expect((await repo.getPointsToday()).total).toBe(3);
  });

  it('leggere punti e storico non cambia stati e risposte', async () => {
    const book = await repo.createLemma(lemma('书', 'shū'));
    await answer(book.id);
    const before = [await db.srsStates.toArray(), await db.reviews.toArray()];
    await repo.openDay();
    const { scored } = await repo.getPointsToday();
    await repo.loadPointsHistory();
    expect(sumPoints(scored).total).toBe(3);
    expect([await db.srsStates.toArray(), await db.reviews.toArray()]).toEqual(before);
  });
});
