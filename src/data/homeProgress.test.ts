// Test del repository per la Home: parole introdotte e consolidate oggi, ripassi, scrittura e serie di giorni.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';
import type { LemmaInput } from '../core/model';

const input = (zh: string): LemmaInput => ({
  simplified: zh,
  pinyin: 'ni3',
  meaningsIt: ['x'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  tags: [],
});

const NOW = new Date(2026, 11, 17, 12);
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).toISOString();
let n = 0;
let repo: DexieArchiveRepository;

beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`test-home-${n++}`), '0.7.3');
  await repo.init();
});

/** Una risposta registrata direttamente: il test non dipende dalla coda del ripasso. */
async function answer(lemmaId: string, competency: string, when: string, id: string) {
  await repo.db.reviews.add({
    id,
    lemmaId,
    competency,
    rating: 3,
    answeredAt: when,
    responseMs: 1000,
    sessionId: null,
    previousState: null,
  } as never);
}

describe('progressi di oggi', () => {
  it('distingue le parole introdotte oggi da quelle già conosciute, e conta scrittura e ripassi', async () => {
    const known = await repo.createLemma(input('你好'));
    const fresh = await repo.createLemma(input('谢谢'));
    await answer(known.id, 'recognition', at(15), 'r1'); // conosciuta da prima
    await answer(known.id, 'recognition', at(17, 9), 'r2'); // ripasso di oggi
    await answer(fresh.id, 'recognition', at(17, 11), 'r3'); // prima risposta di oggi
    await answer(fresh.id, 'writing', at(17, 11), 'r4'); // scrittura di oggi
    const p = await repo.getHomeProgress(NOW);
    expect(p).toEqual({
      learnedToday: 1,
      consolidatedToday: 1,
      reviewsToday: 1, // solo il ripasso di 你好: le risposte alle parole introdotte oggi non sono ripassi
      writingToday: 1,
    });
  });

  it('senza risposte oggi tutto è zero', async () => {
    const l = await repo.createLemma(input('你好'));
    await answer(l.id, 'recognition', at(16), 'r1');
    expect(await repo.getHomeProgress(NOW)).toEqual({
      learnedToday: 0,
      consolidatedToday: 0,
      reviewsToday: 0,
      writingToday: 0,
    });
  });
});

describe('serie di giorni', () => {
  it('conta i giorni con risposte, da oggi o da ieri', async () => {
    const l = await repo.createLemma(input('你好'));
    await answer(l.id, 'recognition', at(15), 'a');
    await answer(l.id, 'recognition', at(16), 'b');
    await answer(l.id, 'recognition', at(17), 'c');
    expect(await repo.getStreakDays(NOW)).toBe(3);
  });
});
