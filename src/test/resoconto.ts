// Dati finti per il resoconto del tutor: costruttori per i test e una storia di studio inventata, sempre uguale, per l'esempio in docs/.
import { readFileSync } from 'node:fs';
import type { DailyReportData, DailyReportOptions } from '../core/dailyReport';
import { hashString, seededRandom } from '../core/exercises';
import { buildHskIndex, parseHsk30 } from '../core/hskList';
import type { HskIndex } from '../core/hskList';
import type {
  Competency,
  HskLevel,
  Lemma,
  Rating,
  ReviewRecord,
  SrsState,
  StudySession,
} from '../core/model';
import { scheduleReview } from '../core/srs';
import { readStudySettings } from '../core/studySettings';

export function fakeLemma(id: string, over: Partial<Lemma> = {}): Lemma {
  return {
    id,
    simplified: id,
    pinyin: 'shū',
    pinyinNumeric: 'shu1',
    pinyinPlain: 'shu',
    meaningsIt: ['libro'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
    archived: false,
    ...over,
  };
}

let serial = 0;
export function fakeReview(
  lemmaId: string,
  answeredAt: string,
  rating: Rating,
  over: Partial<ReviewRecord> = {},
): ReviewRecord {
  serial += 1;
  return {
    id: `r${serial}`,
    lemmaId,
    competency: 'recognition',
    rating,
    answeredAt,
    responseMs: 4000 + serial,
    sessionId: null,
    previousState: null,
    ...over,
  };
}

export function fakeState(
  lemmaId: string,
  competency: Competency,
  over: Partial<SrsState> = {},
): SrsState {
  return {
    id: `${lemmaId}:${competency}`,
    lemmaId,
    competency,
    due: '2026-12-31T10:00:00.000Z',
    stability: 5,
    difficulty: 5,
    reps: 2,
    lapses: 0,
    state: 2,
    lastReview: '2026-03-01T10:00:00.000Z',
    paramsVersion: 'x',
    learningSteps: 0,
    scheduledDays: 3,
    elapsedDays: 2,
    createdAt: '2026-02-01T10:00:00.000Z',
    updatedAt: '2026-03-01T10:00:00.000Z',
    ...over,
  };
}

export function fakeSession(
  id: string,
  startedAt: string,
  endedAt: string | null,
  over: Partial<StudySession> = {},
): StudySession {
  return {
    id,
    startedAt,
    endedAt,
    plannedCount: 10,
    completedCount: 10,
    mode: 'today',
    ...over,
  };
}

export const fakeHsk = (words: [string, HskLevel][]): HskIndex =>
  buildHskIndex(
    words.map(([zh, level], order) => ({ zh, level, py: '', en: '', order })),
  );

export function fakeData(over: Partial<DailyReportData> = {}): DailyReportData {
  return {
    lemmas: [],
    states: [],
    reviews: [],
    extra: [],
    sessions: [],
    grammarReviews: [],
    grammarCards: [],
    hsk: fakeHsk([]),
    clozeLemmaIds: new Set(),
    audioLemmaIds: new Set(['qualcuno']),
    hskAuto: { enabled: true, threshold: 10 },
    writingGoalPerDay: 10,
    lastSyncAt: null,
    srsResetAt: null,
    ...over,
  };
}

export const fakeOptions = (
  now: string,
  over: Partial<DailyReportOptions> = {},
): DailyReportOptions => ({
  date: now.slice(0, 10),
  timeZone: 'Europe/Rome',
  now: new Date(now),
  app: { version: '0.0.0', commit: 'esempio' },
  settings: readStudySettings(() => undefined, true),
  syncPhase: 'done',
  ...over,
});

/** Quaranta giorni di studio inventati: parole vere della lista HSK 3, risposte casuali ma ripetibili, stati calcolati da FSRS. */
export function exampleStudy(): { data: DailyReportData; options: DailyReportOptions } {
  const hsk = buildHskIndex(parseHsk30(readFileSync('src/data/hsk30/hsk30.js', 'utf-8')));
  const rng = seededRandom(hashString('resoconto di esempio'));
  const DAY = 86_400_000;
  const now = new Date('2026-03-30T19:30:00.000Z');
  const lemmas = hsk.entries
    .filter((e) => hsk.byZh.get(e.zh) === e && e.level === 3)
    .slice(0, 260)
    .map((e, i) =>
      fakeLemma(`parola-${String(i).padStart(3, '0')}`, {
        simplified: e.zh,
        pinyin: e.py,
        meaningsIt: [],
        meaningsEn: [e.en],
        hskLevel: 3,
      }),
    );
  const states = new Map<string, SrsState>();
  const reviews: ReviewRecord[] = [];
  const sessions: StudySession[] = [];
  const data = fakeData({
    lemmas,
    hsk,
    audioLemmaIds: new Set(lemmas.filter((_, i) => i % 3 === 0).map((l) => l.id)),
    clozeLemmaIds: new Set(lemmas.map((l) => l.id)),
    lastSyncAt: '2026-03-30T19:25:00.000Z',
  });
  const answer = (id: string, competency: Competency, at: Date, sessionId: string) => {
    const key = `${id}|${competency}`;
    const previous = states.get(key) ?? null;
    const luck = rng();
    const rating: Rating = luck < 0.1 ? 1 : luck < 0.24 ? 2 : luck < 0.85 ? 3 : 4;
    const state = scheduleReview(
      previous,
      { lemmaId: id, competency, newId: () => key },
      rating,
      at,
    );
    states.set(key, state);
    const wrong = rating === 1;
    reviews.push({
      id: `risposta-${reviews.length}`,
      lemmaId: id,
      competency,
      rating,
      answeredAt: at.toISOString(),
      responseMs: 2500 + Math.round(rng() * 9000),
      sessionId,
      previousState: previous,
      ...(competency === 'listening'
        ? {
            listening: {
              kind: 'dictation' as const,
              target: 'word' as const,
              answer: '',
              correct: !wrong,
              ...(wrong ? { errorKind: 'tone' as const } : {}),
              rate: 1,
              plays: 1,
            },
            // Le risposte più vecchie non hanno la fonte.
            ...(now.getTime() - at.getTime() < 5 * DAY
              ? { audioSource: 'imported' as const }
              : {}),
          }
        : {}),
      ...(competency === 'production'
        ? {
            production: {
              kind: 'fromMeaning' as const,
              answer: '',
              verdict: wrong ? ('wrong' as const) : ('correct' as const),
              ...(wrong ? { errorKind: 'character' as const } : {}),
            },
          }
        : {}),
    });
  };
  const next: Competency[] = ['recall', 'pinyin', 'listening', 'cloze', 'production'];
  for (let day = 39; day >= 0; day--) {
    if (day === 12 || day === 25) continue; // due giorni di pausa
    const start = new Date(now.getTime() - day * DAY - 90 * 60_000);
    const id = `sessione-${day}`;
    let at = start.getTime();
    const tick = () => new Date((at += 14_000));
    const before = reviews.length;
    const due = [...states.values()]
      .filter((s) => s.due <= start.toISOString())
      .sort((a, b) => a.due.localeCompare(b.due))
      .slice(0, 90);
    for (const s of due) answer(s.lemmaId, s.competency, tick(), id);
    lemmas.slice(0, (39 - day) * 5).forEach((l, i) => {
      const c = next.find((x) => !states.has(`${l.id}|${x}`));
      if (!c || (i + day) % 9 || !states.has(`${l.id}|recognition`)) return;
      if (c !== 'listening' || data.audioLemmaIds.has(l.id)) answer(l.id, c, tick(), id);
    });
    lemmas
      .filter((l) => !states.has(`${l.id}|recognition`))
      .slice(0, 5)
      .forEach((l) => answer(l.id, 'recognition', tick(), id));
    const done = reviews.length - before;
    sessions.push(
      fakeSession(id, start.toISOString(), new Date(at + 20_000).toISOString(), {
        plannedCount: done,
        completedCount: done,
      }),
    );
  }
  // Oggi anche una sessione lasciata aperta, il ripasso infinito e una scheda di grammatica.
  sessions.push(
    fakeSession('aperta', '2026-03-30T19:10:00.000Z', null, {
      plannedCount: 12,
      completedCount: 2,
    }),
  );
  answer(lemmas[0].id, 'recall', new Date('2026-03-30T19:10:20.000Z'), 'aperta');
  answer(lemmas[1].id, 'recall', new Date('2026-03-30T19:10:40.000Z'), 'aperta');
  data.extra = [3, 2, 1, 3].map((rating, i) => ({
    at: `2026-03-30T19:1${5 + i}:00.000Z`,
    competency: 'recognition',
    rating,
    sessionId: null,
  }));
  data.grammarCards = [{ id: 'ba', title: 'Frase con 把', level: 3, verified: false }];
  data.grammarReviews = [
    {
      id: 'g1',
      structureId: 'ba',
      rating: 1,
      answeredAt: '2026-03-30T19:20:00.000Z',
      responseMs: 60_000,
      previousState: null,
      outcome: {
        steps: [{ step: 'reorder', answer: '', correct: false, category: 'order' }],
        errors: ['order'],
      },
    },
  ];
  data.states = [...states.values()];
  data.reviews = reviews;
  data.sessions = sessions;
  return { data, options: fakeOptions(now.toISOString()) };
}
