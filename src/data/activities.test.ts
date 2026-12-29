// Test dei contenuti dell'AI nell'archivio: passi, risposte, rinvio, cambio di giorno, reimportazione; mai gli stati SRS.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { pendingToday } from '../core/activities';
import { readTutorImport } from '../core/activityImport';
import { TUTOR_EXAMPLE } from '../core/tutorPrompt';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

let clock: Date;
let repo: DexieArchiveRepository;
let n = 0;
const id = TUTOR_EXAMPLE.activities[0].id;
const drafts = () => readTutorImport(JSON.stringify(TUTOR_EXAMPLE)).activities;
const answer = (questionId: string, correct = true) => ({
  questionId,
  choice: 0,
  correct,
  ms: 1000,
  answeredAt: clock.toISOString(),
});

beforeEach(async () => {
  clock = new Date(2026, 2, 10, 9);
  repo = new DexieArchiveRepository(new HanziDb(`test-att-${++n}`), 'x', () => clock);
  await repo.init();
});

describe('contenuti dell’AI', () => {
  it('si completano una volta sola e non toccano ripassi e stati', async () => {
    await repo.importActivities(drafts());
    await repo.setActivityStep(id, 1, 60_000);
    await repo.answerActivity(id, answer('q1', false));
    await repo.answerActivity(id, answer('q1', true));
    await repo.setActivityStep(id, 2, 0);
    await repo.answerActivity(id, { ...answer('q2'), reason: 'perché sì' });
    await repo.gradeActivityReason(id, 'q2', 'partly');
    const done = await repo.setActivityStep(id, 3, 0);
    expect(done).toMatchObject({
      ms: 62_000,
      answers: [
        { questionId: 'q1', correct: false },
        { questionId: 'q2', selfGrade: 'partly', reason: 'perché sì' },
      ],
    });
    await repo.setActivityStep(id, 3, 0);
    const types = (await repo.db.events.toArray()).map((e) => e.type);
    expect(types.filter((t) => t === 'activity.completed')).toHaveLength(1);
    expect(await repo.db.srsStates.count()).toBe(0);
    expect(await repo.db.reviews.count()).toBe(0);
    expect((await repo.getActivity(id))?.shelf).toBe('done');
  });

  it('rimandata resta nella giornata; il giorno dopo passa tra quelle da riprendere', async () => {
    await repo.importActivities(drafts());
    await repo.postponeActivity(id);
    const [row] = pendingToday(await repo.listActivities(), '2026-03-10');
    expect(row.progress?.laterOn).toBe('2026-03-10');
    clock = new Date(2026, 2, 11, 0, 1);
    expect((await repo.getActivity(id))?.shelf).toBe('missed');
    expect(pendingToday(await repo.listActivities(), '2026-03-11')).toEqual([]);
  });

  it('reimportare non crea doppioni e conserva le risposte', async () => {
    await repo.importActivities(drafts());
    await repo.answerActivity(id, answer('q1'));
    expect((await repo.importActivities(drafts()))[0].outcome).toBe('same');
    expect(await repo.db.activities.count()).toBe(1);
    expect((await repo.getActivity(id))?.progress?.answers).toHaveLength(1);
  });
});
