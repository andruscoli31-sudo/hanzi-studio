// Test: applicare una bozza aggiorna i campi della parola ma non tocca la storia di studio (stati SRS e ripassi).
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';
import { parseDraftLines, planDraftChanges } from '../core/drafts';
import type { LemmaInput } from '../core/model';

const input = (zh: string, over: Partial<LemmaInput> = {}): LemmaInput => ({
  simplified: zh,
  pinyin: '',
  meaningsIt: [],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  tags: [],
  ...over,
});

let n = 0;
let repo: DexieArchiveRepository;
beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`test-draftstudy-${n++}`), '0.7.3');
  await repo.init();
});

describe('bozze e storia di studio', () => {
  it('una parola studiata senza livello riceve il contenuto dall’IA e conserva stati e ripassi', async () => {
    const lemma = await repo.createLemma(input('王'));
    await repo.recordReview({
      lemmaId: lemma.id,
      competency: 'recognition',
      rating: 3,
      responseMs: 1200,
      sessionId: null,
    });
    const statesBefore = await repo.db.srsStates.toArray();
    const reviewsBefore = await repo.db.reviews.toArray();
    expect(statesBefore).toHaveLength(1);
    expect(reviewsBefore).toHaveLength(1);

    const parsed = parseDraftLines('王;wáng;;re. 王 是一个姓。');
    const plan = planDraftChanges(parsed.items, await repo.db.lemmas.toArray());
    expect(plan.changes).toHaveLength(1);
    expect(plan.changes[0]).toMatchObject({ kind: 'update', lemmaId: lemma.id });

    await repo.applyDraftChanges(plan.changes);

    const updated = await repo.db.lemmas.get(lemma.id);
    expect(updated?.pinyin).toBe('wáng');
    expect(updated?.meaningsIt).toEqual(['re']);
    expect(await repo.db.srsStates.toArray()).toEqual(statesBefore);
    expect(await repo.db.reviews.toArray()).toEqual(reviewsBefore);
  });
});
