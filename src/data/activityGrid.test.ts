// Test della griglia di costanza: anche le risposte del ripasso infinito contano come giorno di studio.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';
import { activityGrid } from '../core/stats';

let repo: DexieArchiveRepository;
let db: HanziDb;
let dbCount = 0;
beforeEach(async () => {
  db = new HanziDb(`test-grid-${++dbCount}`);
  repo = new DexieArchiveRepository(db, '0.7.3');
  await repo.init();
});

describe('griglia di costanza', () => {
  it('un giorno con solo risposte del ripasso infinito compare nella griglia', async () => {
    const now = new Date(2026, 5, 15, 12, 0, 0);
    const yesterday = new Date(2026, 5, 14, 18, 0, 0).toISOString();
    // Risposta extra di ieri (evento, niente riga in reviews, come scrive il ripasso infinito).
    await db.events.add({
      id: 'extra-1',
      type: 'review.extra',
      entityType: 'lemma',
      entityId: 'l1',
      payload: { competency: 'recognition', rating: 3 },
      createdAt: yesterday,
      deviceId: 'd',
    } as never);
    const data = await repo.loadStatsData(now);
    const grid = activityGrid(data.reviewTimestamps, now);
    expect(grid.find((d) => d.date === '2026-06-14')?.count).toBe(1);
  });
});
