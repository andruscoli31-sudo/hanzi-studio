// Punti del giorno: valori, regole e calcolo dalle risposte registrate. Strumento parallelo: non legge né scrive mai FSRS.
import type { ActivityProgress, TutorActivity } from './activities';
import { activityCharacters } from './activities';
import { dayKey } from './day';
import type { GrammarReview } from './grammar';
import { GRAMMAR_STEPS } from './grammar';
import type { Competency, Rating, ReviewRecord, SrsState } from './model';

/** Tutti i valori in un posto solo. Le ragioni dei numeri sono in docs/punti.md. */
export const POINTS = {
  base: {
    recognition: 1,
    pinyin: 1,
    recall: 2,
    cloze: 2,
    listening: 2,
    dictation: 3,
    /** Più un punto per carattere. */
    writing: 1,
    production: 5,
    /** Un giro intero, qualunque sia il numero di coppie. */
    matching: 3,
    grammar: 3,
    formula: 8,
    reading: 10,
  },
  perWrittenCharacter: 1,
  /** Testi e dialoghi: un punto ogni 15 caratteri. */
  charactersPerPoint: 15,
  perReadingQuestion: 5,
  perFormulaQuestion: 3,
  newWord: 2,
  /** Con questo numero di scadute a inizio giornata, o di più, le parole nuove non danno extra. */
  newWordMaxDue: 100,
  longWord: 1,
  longWordCharacters: 3,
  hardWord: 1,
  hardLapses: 3,
  hardStability: 1,
  hardReps: 3,
  /** La stessa carta di nuovo nello stesso giorno: un punto la seconda volta, poi nessuno. */
  repeats: [1],
} as const;

export const SETTING_POINTS_GOAL = 'srs.points.goal';
export const SETTING_POINTS_SHOW = 'srs.points.show';
export const POINTS_GOAL = { min: 20, max: 500, step: 10, default: 100 } as const;

export function readPointsGoal(value: unknown): number {
  const n = typeof value === 'number' ? value : NaN;
  if (!Number.isFinite(n)) return POINTS_GOAL.default;
  return Math.min(POINTS_GOAL.max, Math.max(POINTS_GOAL.min, Math.round(n)));
}

/** Righe del riepilogo: attività, extra e ripetizioni. */
export const POINT_KEYS = [
  'recognition',
  'recall',
  'listening',
  'dictation',
  'pinyin',
  'cloze',
  'writing',
  'production',
  'matching',
  'grammar',
  'formula',
  'reading',
  'repeat',
  'newWord',
  'longWord',
  'hardWord',
] as const;
export type PointKey = (typeof POINT_KEYS)[number];

/** Una risposta del ripasso infinito che non ha aggiornato lo stato. */
export interface ExtraPoint {
  at: string;
  lemmaId: string;
  competency: Competency;
  sessionId: string | null;
  dictation?: boolean;
  roundId?: string;
}

export interface PointsInput {
  reviews: readonly ReviewRecord[];
  /** Risposte di `reviews` date nel ripasso infinito: valgono solo la base. */
  extraReviewIds: ReadonlySet<string>;
  extra: readonly ExtraPoint[];
  grammarReviews: readonly GrammarReview[];
  activities: readonly { activity: TutorActivity; progress: ActivityProgress | null }[];
  /** Caratteri della parola, per la lunghezza. */
  wordOf: (lemmaId: string) => string;
  /** Risposte che hanno introdotto una parola. */
  introductions: ReadonlySet<string>;
  /** Scadute a inizio giornata, se salvate. */
  dueAtStart: (day: string) => number | null;
}

/** Una cosa fatta che vale punti (anche zero, se è una ripetizione). */
export interface Scored {
  day: string;
  at: string;
  key: PointKey;
  base: number;
  extras: { newWord: number; longWord: number; hardWord: number };
  points: number;
  sessionId: string | null;
  lemmaId: string | null;
  competency: Competency | null;
  rating: Rating | null;
  introduces: boolean;
  hard: boolean;
}

const hanCount = (s: string) => s.match(/\p{Script=Han}/gu)?.length ?? 0;

/** Molti errori passati, oppure ancora instabile dopo più risposte. */
export function isHardState(
  s: Pick<SrsState, 'lapses' | 'reps' | 'stability'> | null,
): boolean {
  if (!s) return false;
  return (
    s.lapses >= POINTS.hardLapses ||
    (s.reps >= POINTS.hardReps && s.stability < POINTS.hardStability)
  );
}

export function activityPoints(a: TutorActivity): { key: PointKey; points: number } {
  if (a.kind === 'grammar')
    return {
      key: 'formula',
      points: POINTS.base.formula + POINTS.perFormulaQuestion * a.questions.length,
    };
  return {
    key: 'reading',
    points:
      POINTS.base.reading +
      Math.floor(activityCharacters(a) / POINTS.charactersPerPoint) +
      POINTS.perReadingQuestion * a.questions.length,
  };
}

/** Giri di accoppiamento salvati prima che avessero un codice: almeno tre risposte di fila con lo stesso tempo. */
function legacyRounds(reviews: readonly ReviewRecord[]): Map<string, string> {
  const out = new Map<string, string>();
  let run: ReviewRecord[] = [];
  const close = () => {
    if (run.length >= 3) for (const r of run) out.set(r.id, `prima:${run[0].id}`);
    run = [];
  };
  for (const r of reviews) {
    const last = run[0];
    if (
      last &&
      (r.sessionId !== last.sessionId ||
        r.responseMs !== last.responseMs ||
        r.competency !== last.competency)
    )
      close();
    if (r.sessionId && r.responseMs > 0 && !r.roundId && !r.legacyId) run.push(r);
    else close();
  }
  close();
  return out;
}

const NO_EXTRAS = { newWord: 0, longWord: 0, hardWord: 0 };

/** Ogni risposta con i suoi punti, in ordine di tempo. Il voto non conta mai: vale lo sforzo. */
export function scoreAnswers(input: PointsInput): Scored[] {
  const reviews = [...input.reviews].sort((a, b) =>
    a.answeredAt.localeCompare(b.answeredAt),
  );
  const rounds = legacyRounds(reviews);
  const answers = [
    ...reviews.map((r) => ({
      at: r.answeredAt,
      lemmaId: r.lemmaId,
      competency: r.competency,
      sessionId: r.sessionId,
      dictation: r.listening?.kind === 'dictation',
      roundId: r.roundId ?? rounds.get(r.id),
      rating: r.rating as Rating | null,
      full: !input.extraReviewIds.has(r.id),
      introduces: input.introductions.has(r.id),
      hard: isHardState(r.previousState),
    })),
    ...input.extra.map((e) => ({
      ...e,
      rating: null as Rating | null,
      full: false,
      introduces: false,
      hard: false,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const out: Scored[] = [];
  const seen = new Map<string, number>();
  const paidRounds = new Set<string>();
  for (const a of answers) {
    const day = dayKey(new Date(a.at));
    const card = `${day}|${a.lemmaId}|${a.competency}`;
    const times = seen.get(card) ?? 0;
    seen.set(card, times + 1);
    const word = input.wordOf(a.lemmaId);
    const common = {
      day,
      at: a.at,
      sessionId: a.sessionId,
      lemmaId: a.lemmaId,
      competency: a.competency,
      rating: a.rating,
      introduces: a.introduces,
      hard: a.hard,
    };
    if (a.roundId) {
      // Un giro si paga una volta sola, con la sua prima risposta.
      const base = paidRounds.has(a.roundId) ? 0 : POINTS.base.matching;
      paidRounds.add(a.roundId);
      out.push({ ...common, key: 'matching', base, extras: NO_EXTRAS, points: base });
      continue;
    }
    if (times > 0) {
      const base = POINTS.repeats[times - 1] ?? 0;
      out.push({ ...common, key: 'repeat', base, extras: NO_EXTRAS, points: base });
      continue;
    }
    const key: PointKey =
      a.competency === 'listening' && a.dictation ? 'dictation' : a.competency;
    const base =
      POINTS.base[key as keyof typeof POINTS.base] +
      (key === 'writing' ? hanCount(word) * POINTS.perWrittenCharacter : 0);
    const due = input.dueAtStart(day);
    const extras = a.full
      ? {
          newWord:
            a.introduces && due !== null && due < POINTS.newWordMaxDue
              ? POINTS.newWord
              : 0,
          longWord:
            key !== 'writing' && hanCount(word) >= POINTS.longWordCharacters
              ? POINTS.longWord
              : 0,
          hardWord: a.hard ? POINTS.hardWord : 0,
        }
      : NO_EXTRAS;
    const points = base + extras.newWord + extras.longWord + extras.hardWord;
    out.push({ ...common, key, base, extras, points });
  }

  const other = (at: string, key: PointKey, points: number): Scored => ({
    day: dayKey(new Date(at)),
    at,
    key,
    base: points,
    extras: NO_EXTRAS,
    points,
    sessionId: null,
    lemmaId: null,
    competency: null,
    rating: null,
    introduces: false,
    hard: false,
  });
  for (const g of input.grammarReviews) {
    // Scheda completa: riconoscimento, riordino, traduzione e produzione.
    const key = g.outcome.steps.length >= GRAMMAR_STEPS.length ? 'formula' : 'grammar';
    out.push(other(g.answeredAt, key, POINTS.base[key]));
  }
  for (const { activity, progress } of input.activities) {
    if (!progress?.completedAt) continue;
    const { key, points } = activityPoints(activity);
    out.push(other(progress.completedAt, key, points));
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

export interface PointRow {
  key: PointKey;
  count: number;
  points: number;
}

export interface PointTotal {
  total: number;
  rows: PointRow[];
}

/** Totale e provenienza: la somma delle righe è sempre il totale. */
export function sumPoints(scored: readonly Scored[]): PointTotal {
  const rows = new Map<PointKey, PointRow>();
  const add = (key: PointKey, points: number, count = 1) => {
    const row = rows.get(key) ?? { key, count: 0, points: 0 };
    row.count += count;
    row.points += points;
    rows.set(key, row);
  };
  let total = 0;
  for (const s of scored) {
    total += s.points;
    // Un giro è una cosa sola, anche se ha sei risposte.
    add(s.key, s.base, s.key === 'matching' && s.base === 0 ? 0 : 1);
    for (const e of ['newWord', 'longWord', 'hardWord'] as const)
      if (s.extras[e]) add(e, s.extras[e]);
  }
  return { total, rows: POINT_KEYS.flatMap((k) => rows.get(k) ?? []) };
}

export function pointsByDay(scored: readonly Scored[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of scored) out.set(s.day, (out.get(s.day) ?? 0) + s.points);
  return out;
}

/** Ritmo tipico usato solo per spiegare l'obiettivo: circa tre punti al minuto (docs/punti.md). */
export const MINUTES_PER_POINT = 1 / 3;
