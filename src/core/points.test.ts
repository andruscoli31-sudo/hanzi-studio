// Test dei punti: tabella dei valori, extra, ripetizioni, giri, letture una sola volta, cambio di giorno, calibrazione.
import { describe, expect, it } from 'vitest';
import type { TutorActivity } from './activities';
import { emptyProgress } from './activities';
import { POINTS_GOAL, readPointsGoal, scoreAnswers, sumPoints } from './points';
import type { PointsInput } from './points';
import type { Competency, ReviewRecord } from './model';
import { fakeReview, fakeState } from '../test/resoconto';

const at = (h: number, m = 0, day = 9) => new Date(2026, 2, day, h, m).toISOString();
const input = (over: Partial<PointsInput> = {}): PointsInput => ({
  reviews: [],
  extraReviewIds: new Set(),
  extra: [],
  grammarReviews: [],
  activities: [],
  wordOf: (id) => id,
  introductions: new Set(),
  dueAtStart: () => 0,
  ...over,
});
const total = (over: Partial<PointsInput>) => sumPoints(scoreAnswers(input(over))).total;
const one = (competency: Competency, over: Partial<ReviewRecord> = {}, word = '书') =>
  total({ reviews: [fakeReview(word, at(9), 3, { competency, ...over })] });

const activity = (chars: number, questions: number, kind: TutorActivity['kind']) =>
  ({
    id: 'a',
    kind,
    lines: [{ zh: '好'.repeat(chars), pinyin: '', it: '' }],
    formula: null,
    questions: Array.from({ length: questions }, () => ({})),
  }) as unknown as TutorActivity;
const done = (iso: string) => ({ ...emptyProgress('a', iso), completedAt: iso });

describe('valori di base', () => {
  it('segue la tabella', () => {
    expect(one('recognition')).toBe(1);
    expect(one('pinyin')).toBe(1);
    expect(one('recall')).toBe(2);
    expect(one('cloze')).toBe(2);
    expect(one('listening')).toBe(2);
    expect(
      one('listening', { listening: { kind: 'dictation' } as ReviewRecord['listening'] }),
    ).toBe(3);
    expect(one('production')).toBe(5);
    expect(one('writing', {}, '学习')).toBe(3);
  });

  it('una risposta sbagliata vale quanto una giusta', () => {
    for (const rating of [1, 2, 3, 4] as const)
      expect(total({ reviews: [fakeReview('书', at(9), rating)] })).toBe(1);
  });

  it('grammatica: esercizio 3, scheda completa 8', () => {
    const g = (steps: number) => ({
      id: `g${steps}`,
      structureId: 'ba',
      rating: 3 as const,
      answeredAt: at(9),
      responseMs: 1,
      previousState: null,
      outcome: {
        steps: Array.from({ length: steps }, () => ({
          step: 'reorder' as const,
          answer: '',
          correct: true,
        })),
        errors: [],
      },
    });
    expect(total({ grammarReviews: [g(1)] })).toBe(3);
    expect(total({ grammarReviews: [g(4)] })).toBe(8);
  });
});

describe('letture', () => {
  it('un testo impegnativo con domande vale circa 40–60 punti, solo se completato', () => {
    const points = (chars: number, questions: number) =>
      total({
        activities: [
          { activity: activity(chars, questions, 'reading'), progress: done(at(9)) },
        ],
      });
    expect(points(250, 3)).toBe(41);
    expect(points(500, 3)).toBe(58);
    const unfinished = { ...done(at(9)), completedAt: null, step: 2 };
    expect(
      total({
        activities: [{ activity: activity(250, 3, 'reading'), progress: unfinished }],
      }),
    ).toBe(0);
  });
});

describe('extra', () => {
  const review = fakeReview('图书馆', at(9), 3);
  it('parola nuova solo con meno di 100 scadute note al mattino', () => {
    const introduces = (due: number | null) =>
      total({
        reviews: [fakeReview('书', at(9), 3, { id: 'n' })],
        introductions: new Set(['n']),
        dueAtStart: () => due,
      });
    expect(introduces(99)).toBe(3);
    expect(introduces(100)).toBe(1);
    expect(introduces(null)).toBe(1);
  });
  it('parola lunga, tranne nella scrittura', () => {
    expect(total({ reviews: [review] })).toBe(2);
    expect(one('writing', {}, '图书馆')).toBe(4);
  });
  it('parola difficile: molti errori o stabilità molto bassa dopo più risposte', () => {
    const hard = (over: object) =>
      one('recognition', { previousState: fakeState('书', 'recognition', over) });
    expect(hard({ lapses: 3 })).toBe(2);
    expect(hard({ reps: 3, stability: 0.5 })).toBe(2);
    expect(hard({ reps: 1, stability: 0.5 })).toBe(1);
  });
});

describe('ripetizioni e ripasso infinito', () => {
  it('la stessa carta nello stesso giorno rende sempre meno, il giorno dopo di nuovo piena', () => {
    const recall = (iso: string) => fakeReview('书', iso, 1, { competency: 'recall' });
    expect(total({ reviews: [recall(at(9)), recall(at(9, 5)), recall(at(9, 9))] })).toBe(
      3,
    );
    expect(total({ reviews: [recall(at(9)), recall(at(9, 0, 10))] })).toBe(4);
  });

  it('ripasso infinito: solo la base, anche quando aggiorna lo stato', () => {
    const extra = {
      at: at(9),
      lemmaId: '图书馆',
      competency: 'recall' as const,
      sessionId: null,
    };
    expect(total({ extra: [extra] })).toBe(2);
    const review = fakeReview('图书馆', at(9), 3, { id: 'x', competency: 'recall' });
    expect(total({ reviews: [review], extraReviewIds: new Set(['x']) })).toBe(2);
    // Carta già fatta nel ripasso normale: conta come ripetizione.
    expect(total({ reviews: [review], extra: [{ ...extra, at: at(10) }] })).toBe(4);
  });
});

describe('giri di accoppiamento', () => {
  const round = (roundId?: string) =>
    ['书', '人', '大', '小', '水', '火'].map((w) =>
      fakeReview(w, at(9), 3, { sessionId: 's', responseMs: 21_000, roundId }),
    );
  it('un giro vale 3, con il codice o riconosciuto dai tempi uguali', () => {
    expect(total({ reviews: round('g1') })).toBe(3);
    expect(total({ reviews: round() })).toBe(3);
    const rows = sumPoints(scoreAnswers(input({ reviews: round('g1') }))).rows;
    expect(rows).toEqual([{ key: 'matching', count: 1, points: 3 }]);
  });
});

describe('giorno e obiettivo', () => {
  it('a mezzanotte del dispositivo si riparte da zero', () => {
    const scored = scoreAnswers(
      input({
        reviews: [fakeReview('书', at(23, 59), 3), fakeReview('书', at(0, 1, 10), 3)],
      }),
    );
    expect(scored.map((s) => [s.day, s.points])).toEqual([
      ['2026-03-09', 1],
      ['2026-03-10', 1],
    ]);
  });
  it('le righe sommano sempre al totale', () => {
    const { total: t, rows } = sumPoints(
      scoreAnswers(
        input({
          reviews: [fakeReview('图书馆', at(9), 1), fakeReview('图书馆', at(10), 1)],
          activities: [{ activity: activity(90, 2, 'grammar'), progress: done(at(11)) }],
        }),
      ),
    );
    expect(rows.reduce((n, r) => n + r.points, 0)).toBe(t);
    expect(t).toBe(2 + 1 + 14);
  });
  it('obiettivo fuori scala o illeggibile', () => {
    expect(readPointsGoal(undefined)).toBe(POINTS_GOAL.default);
    expect(readPointsGoal(5)).toBe(POINTS_GOAL.min);
    expect(readPointsGoal(9999)).toBe(POINTS_GOAL.max);
  });
});
