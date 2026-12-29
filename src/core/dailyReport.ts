// Resoconto per il tutor: aggregazione pura dei dati di studio per giorno, nel fuso dichiarato. La stesura è in dailyReportMarkdown.ts.
import type { ActivityKind, DayRecord, SelfGrade, ShelvedActivity } from './activities';
import { confusionPairs } from './confusions';
import { sumPoints } from './points';
import type { PointRow, Scored } from './points';
import type { AudioSource } from './listening';
import type { GrammarErrorCategory, GrammarReview } from './grammar';
import { planAutoAdd, HSK_AUTO_BATCH } from './hskAuto';
import type { HskIndex } from './hskList';
import { countByLevel } from './hskList';
import { meaningText } from './lemmaText';
import { masteryOf } from './mastery';
import { COMPETENCIES } from './model';
import type { Competency, Lemma, ReviewRecord, SrsState, StudySession } from './model';
import { isRemembered, isWellRemembered, percentOf } from './outcomes';
import { MIN_TRIALS_FOR_PERCENT, MONTH_DAYS, WEEK_DAYS } from './stats';
import { DAY_MS, isEligible } from './studyQueue';
import type { StudySettings } from './studySettings';

/** 2: aggiunge parole sbagliate, coppie confuse, risposte ai contenuti dell'AI, punti e nota. */
export const REPORT_SCHEMA_VERSION = 2;
/** Sotto questo numero di risposte le percentuali delle finestre non si mostrano. */
export const REPORT_MIN_SAMPLE = MIN_TRIALS_FOR_PERCENT;
export const WEAK_WORDS_LIMIT = 20;
export const WRONG_WORDS_LIMIT = 60;
export const CONFUSIONS_LIMIT = 15;
export const NOTE_MAX = 2000;
/** Oltre questa durata una sessione chiusa è probabilmente rimasta aperta: si segnala. */
export const LONG_SESSION_MS = 3 * 60 * 60_000;

/** Fasce di stabilità in giorni: estremo inferiore compreso, superiore escluso. */
export const STABILITY_BANDS = ['<1', '1-7', '7-21', '21-60', '60-180', '>=180'] as const;
const STABILITY_LIMITS = [1, 7, 21, 60, 180];
/** Fasce di padronanza in percentuale (`masteryOf`); i diamanti si contano a parte. */
export const MASTERY_BANDS = ['0-20', '20-40', '40-60', '60-80', '80-100'] as const;

export type ReportLevel = '1' | '2' | '3' | '4' | '5' | '6' | '7-9' | null;
export const REPORT_LEVELS: readonly ReportLevel[] = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7-9',
  null,
];

// ---------- giorni in un fuso dichiarato ----------

/** Giorno di calendario (AAAA-MM-GG) di un istante, nel fuso indicato. */
export type DayKeyOf = (instant: string | Date) => string;

export function dayKeyIn(timeZone: string): DayKeyOf {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  // Gli scarti dei fusi sono multipli di un quarto d'ora: ogni quarto d'ora sta tutto in un solo giorno.
  const cache = new Map<number, string>();
  return (instant) => {
    const ms = new Date(instant).getTime();
    if (!Number.isFinite(ms)) return '';
    const slot = Math.floor(ms / 900_000);
    let key = cache.get(slot);
    if (key === undefined) {
      const parts = Object.fromEntries(
        format.formatToParts(new Date(ms)).map((p) => [p.type, p.value]),
      );
      key = `${parts.year}-${parts.month}-${parts.day}`;
      cache.set(slot, key);
    }
    return key;
  };
}

/** Sposta un giorno AAAA-MM-GG di N giorni di calendario. */
export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// ---------- dati in ingresso ----------

/** Una risposta del ripasso infinito non annullata. */
export interface ExtraAnswer {
  at: string;
  competency: Competency;
  rating: number;
  sessionId: string | null;
  audioSource?: AudioSource;
  /** Presente se la risposta ha aggiornato anche lo stato: la stessa risposta sta pure in `reviews`. */
  reviewId?: string;
}

export interface ReportGrammarCard {
  id: string;
  title: string;
  level: number;
  verified: boolean;
}

/** Dati grezzi letti dall'archivio. Niente testi, materiali, note o identificativi del dispositivo. */
export interface DailyReportData {
  /** Tutti i lemmi, anche archiviati. */
  lemmas: Lemma[];
  states: SrsState[];
  reviews: ReviewRecord[];
  extra: ExtraAnswer[];
  sessions: StudySession[];
  grammarReviews: GrammarReview[];
  /** null se il catalogo non si è potuto leggere. */
  grammarCards: ReportGrammarCard[] | null;
  hsk: HskIndex;
  clozeLemmaIds: ReadonlySet<string>;
  audioLemmaIds: ReadonlySet<string>;
  /** Il dispositivo ha una voce cinese e l'ascolto può usarla. */
  syntheticVoice?: boolean;
  recordedLemmaIds?: ReadonlySet<string>;
  hskAuto: { enabled: boolean; threshold: number };
  writingGoalPerDay: number;
  lastSyncAt: string | null;
  /** Contenuti dell'AI con le risposte dello studente. */
  activities: ShelvedActivity[];
  /** Punti: righe delle ultime settimane e giorni salvati; null se lo studente li ha nascosti. */
  points: { scored: Scored[]; days: DayRecord[] } | null;
  /** Ultimo azzeramento degli stati di ripasso, che cancella lo storico delle risposte. */
  srsResetAt: string | null;
}

export interface DailyReportOptions {
  /** Giorno del resoconto, AAAA-MM-GG nel fuso indicato. */
  date: string;
  timeZone: string;
  now: Date;
  app: { version: string; commit: string };
  settings: StudySettings;
  /** Stato della sincronizzazione, senza dettagli né account. */
  syncPhase: string;
  /** Le sole due parti con testo dello studente: si possono togliere una per una. */
  include?: { answers: boolean; note: string };
}

// ---------- resoconto ----------

export interface OutcomeStats {
  answers: number;
  words: number;
  /** Di nuovo, Difficile, Bene, Facile. */
  ratings: { 1: number; 2: number; 3: number; 4: number };
  /** Voto ≥ 2: numeratore di `retention`. */
  remembered: number;
  /** Voto ≥ 3: numeratore di `quality`. */
  wellRemembered: number;
  /** Percentuale intera; null se non si può o non si deve mostrare. */
  retention: number | null;
  quality: number | null;
  /** Meno di 20 risposte. */
  smallSample: boolean;
}

export interface SessionStats {
  sessions: number;
  plannedCards: number;
  completedCards: number;
  /** Solo sessioni chiuse. */
  studyMinutes: number;
  openSessions: number;
  /** Risposte salvate dentro sessioni non chiuse: contate, ma senza minuti di studio. */
  answersInOpenSessions: number;
}

export interface AudioSourceCounts {
  imported: number;
  /** Registrazioni di una persona distribuite con l'app. */
  recorded: number;
  tts: number;
  unknown: number;
}

export interface LevelCount {
  level: ReportLevel;
  count: number;
}

export interface GrammarStructureStats {
  id: string;
  title: string;
  level: number | null;
  verified: boolean;
  answers: number;
  /** Risposte «Di nuovo». */
  errors: number;
  errorCategories: Partial<Record<GrammarErrorCategory, number>>;
}

export interface WindowStats {
  days: number;
  from: string;
  to: string;
  activeDays: number;
  longestStreak: number;
  newWords: number;
  newWordsPerDay: number;
  outcomes: OutcomeStats;
  byCompetency: Record<Competency, OutcomeStats>;
  studyMinutes: number;
  openSessions: number;
}

export interface CompetencySnapshot {
  competency: Competency;
  /** Parole introdotte che in questa competenza non hanno ancora uno stato. */
  neverTried: number;
  new: number;
  learning: number;
  review: number;
  relearning: number;
  /** Stati per fascia di stabilità, nell'ordine di STABILITY_BANDS. */
  stability: number[];
}

export interface LevelSnapshot {
  level: ReportLevel;
  /** Parole distinte della lista HSK dell'app; null per il gruppo senza livello. */
  listWords: number | null;
  introduced: number;
  /** Parole della lista mai studiate: già in archivio, oppure ancora da aggiungere. */
  notIntroduced: number | null;
  notIntroducedInArchive: number;
  /** Introdotte con questo livello ma assenti dalla lista. */
  introducedOffList: number;
  competencies: CompetencySnapshot[];
  stability: number[];
  /** Parole introdotte per fascia di padronanza, nell'ordine di MASTERY_BANDS (diamanti esclusi). */
  mastery: number[];
  diamonds: number;
}

export interface WeakWord {
  simplified: string;
  pinyin: string;
  meaning: string;
  level: ReportLevel;
  weakCompetency: Competency;
  lapses: number;
  again30: number;
  /** Stabilità della competenza debole, in giorni. */
  stabilityDays: number;
  /** Giorno di scadenza della competenza debole. */
  due: string;
}

export interface WordRef {
  simplified: string;
  pinyin: string;
  meaning: string;
}

/** Parola con almeno un «Di nuovo» nel giorno del resoconto. */
export interface WrongWord extends WordRef {
  level: ReportLevel;
  times: number;
  competencies: Competency[];
}

/** Due parole scritte o indicate una al posto dell'altra, in un senso o nell'altro. */
export interface Confusion {
  words: [WordRef, WordRef];
  count: number;
}

export interface ReportActivity {
  title: string;
  kind: ActivityKind;
  completed: boolean;
  minutes: number;
  words: string[];
  answers: {
    question: string;
    /** Risposta scelta, come testo. */
    given: string;
    expected: string;
    correct: boolean;
    /** Motivazione scritta dallo studente e come l'ha giudicata. */
    reason?: string;
    selfGrade?: SelfGrade;
  }[];
}

export interface ErrorCounts {
  writing: {
    answers: number;
    wrong: number;
    order: number;
    direction: number;
    shape: number;
    incomplete: number;
  };
  production: {
    answers: number;
    wrong: number;
    unverified: number;
    meaning: number;
    character: number;
    pinyin: number;
    unclassified: number;
  };
  listening: {
    answers: number;
    wrong: number;
    empty: number;
    tone: number;
    syllable: number;
    lexical: number;
  };
  grammar: Record<GrammarErrorCategory, number>;
}

export interface ReportWarning {
  code: string;
  message: string;
}

export interface DailyReport {
  schemaVersion: typeof REPORT_SCHEMA_VERSION;
  metadata: {
    date: string;
    timeZone: string;
    generatedAt: string;
    app: { version: string; commit: string };
    period: { from: string; to: string };
    /** Istante a cui si riferiscono scadenze, istantanea e punti deboli. */
    snapshotAt: string;
    hskList: string;
    warnings: ReportWarning[];
  };
  today: {
    sessions: SessionStats;
    responseTime: { measured: number; totalMs: number; medianMs: number | null };
    newWords: { total: number; byLevel: LevelCount[] };
    outcomes: OutcomeStats;
    byCompetency: Record<Competency, OutcomeStats>;
    byLevel: { level: ReportLevel; outcomes: OutcomeStats }[];
    forgotten: { total: number; byCompetency: Record<Competency, number> };
    due: {
      now: number;
      /** Scadute che l'app non può proporre: modalità spenta, o senza audio o frase. */
      nowNotSchedulable: number;
      laterToday: number;
      next7Days: { date: string; count: number }[];
      overdueMoreThan7Days: number;
    };
    listeningBySource: AudioSourceCounts;
    grammar: { answers: number; structures: GrammarStructureStats[] };
    wrongWords: WrongWord[];
  };
  confusions: { today: Confusion[]; last30: Confusion[] };
  /** null se lo studente ha tolto le sue risposte dal resoconto. */
  aiActivities: ReportActivity[] | null;
  /** null se i punti sono nascosti. */
  points: { total: number; goal: number | null; rows: PointRow[] } | null;
  /** Nota scritta apposta per questo resoconto; null se manca o è stata tolta. */
  note: string | null;
  extraReview: {
    today: {
      answers: number;
      ratings: OutcomeStats['ratings'];
      studyMinutes: number;
      listeningBySource: AudioSourceCounts;
    };
    last7: number;
    last30: number;
    updatesState: boolean;
  };
  currentStreak: number;
  last7: WindowStats;
  last30: WindowStats;
  snapshot: { levels: LevelSnapshot[] };
  weakWords: WeakWord[];
  errorsByType: { today: ErrorCounts; last30: ErrorCounts };
  settings: {
    newCardsPerDay: number;
    sessionMinutes: number;
    competencies: Competency[];
    matching: boolean;
    extraPerDay: number;
    extraUpdatesState: boolean;
    writingGoalPerDay: number;
    hskAuto: {
      enabled: boolean;
      threshold: number;
      batch: number;
      /** L'app non ha un livello obiettivo: segue l'ordine della lista. */
      targetLevel: null;
      /** Livello delle prossime parole che verrebbero aggiunte. */
      nextWordsLevel: ReportLevel;
    };
    newWordsWaiting: number;
  };
  sync: { phase: string; active: boolean; lastAt: string | null };
}

// ---------- calcoli ----------

const perCompetency = <T>(make: (c: Competency) => T) =>
  Object.fromEntries(COMPETENCIES.map((c) => [c, make(c)])) as Record<Competency, T>;

function bandOf(level: number | null | undefined): ReportLevel {
  if (!level) return null;
  return level >= 7 ? '7-9' : (String(level) as ReportLevel);
}

/** Esiti di un gruppo di risposte. `minSample`: sotto questo numero le percentuali restano null. */
export function outcomeStats(
  reviews: readonly Pick<ReviewRecord, 'rating' | 'lemmaId'>[],
  minSample = 1,
): OutcomeStats {
  const ratings = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let remembered = 0;
  let wellRemembered = 0;
  for (const r of reviews) {
    ratings[r.rating] += 1;
    if (isRemembered(r.rating)) remembered += 1;
    if (isWellRemembered(r.rating)) wellRemembered += 1;
  }
  const answers = reviews.length;
  const shown = answers >= minSample;
  return {
    answers,
    words: new Set(reviews.map((r) => r.lemmaId)).size,
    ratings,
    remembered,
    wellRemembered,
    retention: shown ? percentOf(remembered, answers) : null,
    quality: shown ? percentOf(wellRemembered, answers) : null,
    smallSample: answers < REPORT_MIN_SAMPLE,
  };
}

const outcomesByCompetency = (reviews: readonly ReviewRecord[], minSample = 1) =>
  perCompetency((c) =>
    outcomeStats(
      reviews.filter((r) => r.competency === c),
      minSample,
    ),
  );

/**
 * Tempi misurati davvero. Un giro di accoppiamento salva lo stesso tempo su tutte le sue risposte, e così lo swipe
 * dal fronte prima della versione che lo corregge: tempi identici di fila nella stessa sessione valgono una volta.
 */
export function measuredTimes(
  reviews: readonly Pick<
    ReviewRecord,
    'answeredAt' | 'responseMs' | 'sessionId' | 'legacyId'
  >[],
): number[] {
  const out: number[] = [];
  const last = new Map<string | null, number>();
  for (const r of [...reviews].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt))) {
    if (r.legacyId || !(r.responseMs > 0)) continue;
    if (r.sessionId && last.get(r.sessionId) === r.responseMs) continue;
    last.set(r.sessionId, r.responseMs);
    out.push(r.responseMs);
  }
  return out;
}

function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2);
}

const sessionMs = (s: StudySession) =>
  s.endedAt
    ? Math.max(0, new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime() || 0)
    : 0;

const minutesOf = (sessions: readonly StudySession[]) =>
  Math.round(sessions.reduce((sum, s) => sum + sessionMs(s), 0) / 60_000);

function sourceCounts(
  answers: readonly { competency: Competency; audioSource?: AudioSource }[],
): AudioSourceCounts {
  const out: AudioSourceCounts = { imported: 0, recorded: 0, tts: 0, unknown: 0 };
  for (const a of answers)
    if (a.competency === 'listening') out[a.audioSource ?? 'unknown'] += 1;
  return out;
}

function errorCounts(
  reviews: readonly ReviewRecord[],
  grammar: readonly GrammarReview[],
): ErrorCounts {
  const out: ErrorCounts = {
    writing: { answers: 0, wrong: 0, order: 0, direction: 0, shape: 0, incomplete: 0 },
    production: {
      answers: 0,
      wrong: 0,
      unverified: 0,
      meaning: 0,
      character: 0,
      pinyin: 0,
      unclassified: 0,
    },
    listening: { answers: 0, wrong: 0, empty: 0, tone: 0, syllable: 0, lexical: 0 },
    grammar: { order: 0, particle: 0, logic: 0, classifier: 0 },
  };
  for (const r of reviews) {
    if (r.writing) {
      out.writing.answers += 1;
      if (!r.writing.correct) out.writing.wrong += 1;
      for (const c of r.writing.chars) {
        out.writing.order += c.order;
        out.writing.direction += c.direction;
        out.writing.shape += c.shape;
        if (!c.completed) out.writing.incomplete += 1;
      }
    }
    if (r.production) {
      out.production.answers += 1;
      if (r.production.verdict === 'unverified') out.production.unverified += 1;
      if (r.production.verdict === 'wrong') {
        out.production.wrong += 1;
        out.production[r.production.errorKind ?? 'unclassified'] += 1;
      }
    }
    if (r.listening) {
      out.listening.answers += 1;
      if (!r.listening.correct) out.listening.wrong += 1;
      if (r.listening.errorKind) out.listening[r.listening.errorKind] += 1;
    }
  }
  for (const g of grammar) for (const e of g.outcome.errors) out.grammar[e] += 1;
  return out;
}

/** Serie di giorni che finisce in `date` (o il giorno prima, se in `date` non si è ancora studiato). */
function streakEndingAt(active: ReadonlySet<string>, date: string): number {
  let cursor = active.has(date) ? date : addDaysToKey(date, -1);
  let n = 0;
  while (active.has(cursor)) {
    n += 1;
    cursor = addDaysToKey(cursor, -1);
  }
  return n;
}

function longestStreak(active: ReadonlySet<string>, days: readonly string[]): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = active.has(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

function stabilityBand(stability: number): number {
  const i = STABILITY_LIMITS.findIndex((limit) => stability < limit);
  return i < 0 ? STABILITY_LIMITS.length : i;
}

const SYNC_ACTIVE = ['waiting', 'running', 'done', 'offline'];

export function buildDailyReport(
  data: DailyReportData,
  options: DailyReportOptions,
): DailyReport {
  const { date, timeZone, now, settings } = options;
  const dayOf = dayKeyIn(timeZone);
  const today = dayOf(now);
  const nowIso = now.toISOString();

  const lemmaById = new Map(data.lemmas.map((l) => [l.id, l]));
  const activeLemmas = data.lemmas.filter((l) => !l.archived);
  // Un solo livello per parola in tutto il resoconto: quello della lista, altrimenti quello scritto nella scheda.
  const levelOf = (lemma: Lemma | undefined): ReportLevel =>
    lemma ? bandOf(data.hsk.byZh.get(lemma.simplified)?.level ?? lemma.hskLevel) : null;

  // Ripasso infinito: fuori dai conteggi principali anche quando la risposta ha aggiornato lo stato.
  const reviewIds = new Set(data.reviews.map((r) => r.id));
  // Una extra che aggiornava lo stato e poi è stata annullata non ha più la sua risposta.
  const extra = data.extra.filter((e) => !e.reviewId || reviewIds.has(e.reviewId));
  const extraIds = new Set(extra.flatMap((e) => (e.reviewId ? [e.reviewId] : [])));
  const regular = data.reviews.filter((r) => !extraIds.has(r.id));
  const regularSessions = data.sessions.filter((s) => s.mode !== 'extra');

  // Le finestre finiscono nel giorno scelto, compreso.
  const windowDays = (n: number) =>
    Array.from({ length: n }, (_, i) => addDaysToKey(date, i - n + 1));
  const within = <T>(items: readonly T[], at: (item: T) => string, days: number): T[] => {
    const from = addDaysToKey(date, 1 - days);
    return items.filter((item) => {
      const d = dayOf(at(item));
      return d >= from && d <= date;
    });
  };
  const answeredAt = (r: { answeredAt: string }) => r.answeredAt;
  const startedAt = (s: StudySession) => s.startedAt;
  const extraAt = (e: ExtraAnswer) => e.at;

  // Una parola è introdotta con la sua prima risposta; senza risposte (stato importato) vale la data dello stato.
  const firstAnswer = new Map<string, string>();
  for (const r of data.reviews) {
    const cur = firstAnswer.get(r.lemmaId);
    if (!cur || r.answeredAt < cur) firstAnswer.set(r.lemmaId, r.answeredAt);
  }
  const statesByLemma = new Map<string, SrsState[]>();
  for (const s of data.states) {
    const list = statesByLemma.get(s.lemmaId);
    if (list) list.push(s);
    else statesByLemma.set(s.lemmaId, [s]);
  }
  const introductions = new Map(firstAnswer);
  for (const [id, states] of statesByLemma) {
    if (introductions.has(id)) continue;
    introductions.set(id, states.map((s) => s.createdAt).sort()[0]);
  }
  const introduced = (days: number) => within([...introductions], ([, at]) => at, days);

  // ----- oggi -----
  const reviewsToday = within(regular, answeredAt, 1);
  const sessionsToday = within(regularSessions, startedAt, 1);
  const openToday = sessionsToday.filter((s) => !s.endedAt);
  const openIds = new Set(openToday.map((s) => s.id));
  const newToday = introduced(1).map(([id]) => levelOf(lemmaById.get(id)));
  const times = measuredTimes(reviewsToday);
  const byCompetencyToday = outcomesByCompetency(reviewsToday);

  // Scadenze: solo parole attive, allo stato attuale.
  const dueStates = data.states.filter((s) => {
    const l = lemmaById.get(s.lemmaId);
    return l && !l.archived;
  });
  const overdue = dueStates.filter((s) => s.due <= nowIso);
  const schedulable = (s: SrsState) =>
    isEligible(lemmaById.get(s.lemmaId)!, s.competency, data, {
      enabled: settings.competencies,
    });
  const futureByDay = new Map<string, number>();
  for (const s of dueStates) {
    if (s.due <= nowIso) continue;
    const d = dayOf(s.due);
    futureByDay.set(d, (futureByDay.get(d) ?? 0) + 1);
  }
  const weekAgo = now.getTime() - WEEK_DAYS * DAY_MS;

  // Grammatica.
  const cards = new Map((data.grammarCards ?? []).map((c) => [c.id, c]));
  const grammarToday = within(data.grammarReviews, answeredAt, 1);
  const structures = new Map<string, GrammarStructureStats>();
  for (const g of grammarToday) {
    const card = cards.get(g.structureId);
    const row = structures.get(g.structureId) ?? {
      id: g.structureId,
      title: card?.title ?? g.structureId,
      level: card?.level ?? null,
      verified: card?.verified ?? false,
      answers: 0,
      errors: 0,
      errorCategories: {},
    };
    row.answers += 1;
    if (g.rating === 1) row.errors += 1;
    for (const e of g.outcome.errors)
      row.errorCategories[e] = (row.errorCategories[e] ?? 0) + 1;
    structures.set(g.structureId, row);
  }

  // ----- finestre -----
  const activeDays = new Set(regular.map((r) => dayOf(r.answeredAt)));
  const windowStats = (days: number): WindowStats => {
    const keys = windowDays(days);
    const reviews = within(regular, answeredAt, days);
    const sessions = within(regularSessions, startedAt, days);
    const newWords = introduced(days).length;
    return {
      days,
      from: keys[0],
      to: date,
      activeDays: keys.filter((d) => activeDays.has(d)).length,
      longestStreak: longestStreak(activeDays, keys),
      newWords,
      newWordsPerDay: Math.round((newWords / days) * 10) / 10,
      outcomes: outcomeStats(reviews, REPORT_MIN_SAMPLE),
      byCompetency: outcomesByCompetency(reviews, REPORT_MIN_SAMPLE),
      studyMinutes: minutesOf(sessions),
      openSessions: sessions.filter((s) => !s.endedAt).length,
    };
  };

  // ----- istantanea -----
  const isStarted = (l: Lemma) => (statesByLemma.get(l.id) ?? []).some((s) => s.reps > 0);
  const listCounts = countByLevel(data.hsk);
  const levels = REPORT_LEVELS.map((level): LevelSnapshot => {
    const lemmas = activeLemmas.filter((l) => levelOf(l) === level);
    const started = lemmas.filter(isStarted);
    // Per caratteri: due schede con gli stessi caratteri (长 cháng e zhǎng) sono una sola parola della lista.
    const listed = (list: Lemma[]) =>
      new Set(list.map((l) => l.simplified).filter((zh) => data.hsk.byZh.has(zh)));
    const introducedZh = listed(started);
    const archiveZh = listed(lemmas);
    const listWords =
      level === null
        ? null
        : Object.entries(listCounts)
            .filter(([l]) => bandOf(Number(l)) === level)
            .reduce((sum, [, n]) => sum + n, 0);
    const stability = STABILITY_BANDS.map(() => 0);
    const competencies = COMPETENCIES.map((competency): CompetencySnapshot => {
      const row: CompetencySnapshot = {
        competency,
        neverTried: 0,
        new: 0,
        learning: 0,
        review: 0,
        relearning: 0,
        stability: STABILITY_BANDS.map(() => 0),
      };
      for (const l of started) {
        const s = statesByLemma.get(l.id)!.find((x) => x.competency === competency);
        if (!s) {
          row.neverTried += 1;
          continue;
        }
        row[(['new', 'learning', 'review', 'relearning'] as const)[s.state]] += 1;
        const band = stabilityBand(s.stability);
        row.stability[band] += 1;
        stability[band] += 1;
      }
      return row;
    });
    const mastery = MASTERY_BANDS.map(() => 0);
    let diamonds = 0;
    for (const l of started) {
      const m = masteryOf(statesByLemma.get(l.id)!);
      if (m.kind === 'diamond') diamonds += 1;
      else if (m.kind === 'learning')
        mastery[Math.min(MASTERY_BANDS.length - 1, Math.floor(m.ratio * 5 + 1e-9))] += 1;
    }
    return {
      level,
      listWords,
      introduced: introducedZh.size,
      notIntroduced: listWords === null ? null : listWords - introducedZh.size,
      notIntroducedInArchive: [...archiveZh].filter((zh) => !introducedZh.has(zh)).length,
      introducedOffList: started.filter((l) => !data.hsk.byZh.has(l.simplified)).length,
      competencies,
      stability,
      mastery,
      diamonds,
    };
  });

  // ----- punti deboli -----
  const reviews30 = within(regular, answeredAt, MONTH_DAYS);
  const again = new Map<string, number>();
  const againPair = new Map<string, number>();
  for (const r of reviews30) {
    if (r.rating !== 1) continue;
    again.set(r.lemmaId, (again.get(r.lemmaId) ?? 0) + 1);
    const pair = `${r.lemmaId}|${r.competency}`;
    againPair.set(pair, (againPair.get(pair) ?? 0) + 1);
  }
  const weakWords = activeLemmas
    .flatMap((lemma) => {
      const states = statesByLemma.get(lemma.id) ?? [];
      const again30 = again.get(lemma.id) ?? 0;
      const lapses = states.reduce((sum, s) => sum + s.lapses, 0);
      if (!states.length || (!again30 && !lapses)) return [];
      const errors = (s: SrsState) => againPair.get(`${lemma.id}|${s.competency}`) ?? 0;
      const weakest = [...states].sort(
        (a, b) =>
          errors(b) - errors(a) || b.lapses - a.lapses || a.stability - b.stability,
      )[0];
      return [{ lemma, again30, lapses, weakest }];
    })
    .sort(
      (a, b) =>
        b.again30 - a.again30 ||
        b.lapses - a.lapses ||
        a.weakest.stability - b.weakest.stability ||
        a.lemma.id.localeCompare(b.lemma.id),
    )
    .slice(0, WEAK_WORDS_LIMIT)
    .map(({ lemma, again30, lapses, weakest }): WeakWord => ({
      simplified: lemma.simplified,
      pinyin: lemma.pinyin,
      meaning: meaningText(lemma),
      level: levelOf(lemma),
      weakCompetency: weakest.competency,
      lapses,
      again30,
      stabilityDays: Math.round(weakest.stability * 10) / 10,
      due: dayOf(weakest.due),
    }));

  // ----- impostazioni e sincronizzazione -----
  const nextWord = planAutoAdd(
    data.hsk,
    new Set(data.lemmas.map((l) => l.simplified)),
    0,
    1,
    1,
  )[0];
  const extraToday = within(extra, extraAt, 1);
  const extraRatings = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const e of extraToday) extraRatings[e.rating as 1 | 2 | 3 | 4] += 1;

  // ----- parole sbagliate e confuse -----
  const wordRef = (l: Lemma): WordRef => ({
    simplified: l.simplified,
    pinyin: l.pinyin,
    meaning: meaningText(l),
  });
  const wrong = new Map<string, WrongWord>();
  for (const r of reviewsToday) {
    const lemma = lemmaById.get(r.lemmaId);
    if (r.rating !== 1 || !lemma) continue;
    const row = wrong.get(lemma.id) ?? {
      ...wordRef(lemma),
      level: levelOf(lemma),
      times: 0,
      competencies: [],
    };
    row.times += 1;
    if (!row.competencies.includes(r.competency)) row.competencies.push(r.competency);
    wrong.set(lemma.id, row);
  }
  const confusions = (reviews: readonly ReviewRecord[]): Confusion[] =>
    confusionPairs(reviews, data.lemmas)
      .slice(0, CONFUSIONS_LIMIT)
      .map((p) => ({
        words: [wordRef(lemmaById.get(p.a)!), wordRef(lemmaById.get(p.b)!)],
        count: p.count,
      }));

  const last7 = windowStats(WEEK_DAYS);
  const last30 = windowStats(MONTH_DAYS);
  const report: DailyReport = {
    schemaVersion: REPORT_SCHEMA_VERSION,
    metadata: {
      date,
      timeZone,
      generatedAt: nowIso,
      app: options.app,
      period: { from: last30.from, to: date },
      snapshotAt: nowIso,
      hskList:
        'HSK 3.0, lista non ufficiale inclusa nell’app: parole distinte per caratteri, ognuna contata solo nel suo livello più basso (non cumulativa); 7-9 è una fascia unica.',
      warnings: [],
    },
    today: {
      sessions: {
        sessions: sessionsToday.length,
        plannedCards: sessionsToday.reduce((n, s) => n + s.plannedCount, 0),
        completedCards: sessionsToday.reduce((n, s) => n + s.completedCount, 0),
        studyMinutes: minutesOf(sessionsToday),
        openSessions: openToday.length,
        answersInOpenSessions: reviewsToday.filter(
          (r) => r.sessionId && openIds.has(r.sessionId),
        ).length,
      },
      responseTime: {
        measured: times.length,
        totalMs: times.reduce((a, b) => a + b, 0),
        medianMs: median(times),
      },
      newWords: {
        total: newToday.length,
        byLevel: REPORT_LEVELS.map((level) => ({
          level,
          count: newToday.filter((l) => l === level).length,
        })).filter((r) => r.count > 0),
      },
      outcomes: outcomeStats(reviewsToday),
      byCompetency: byCompetencyToday,
      byLevel: REPORT_LEVELS.map((level) => ({
        level,
        outcomes: outcomeStats(
          reviewsToday.filter((r) => levelOf(lemmaById.get(r.lemmaId)) === level),
        ),
      })).filter((r) => r.outcomes.answers > 0),
      forgotten: {
        total: reviewsToday.filter((r) => r.rating === 1).length,
        byCompetency: perCompetency((c) => byCompetencyToday[c].ratings[1]),
      },
      due: {
        now: overdue.length,
        nowNotSchedulable: overdue.filter((s) => !schedulable(s)).length,
        laterToday: futureByDay.get(today) ?? 0,
        next7Days: Array.from({ length: WEEK_DAYS }, (_, i) => {
          const d = addDaysToKey(today, i + 1);
          return { date: d, count: futureByDay.get(d) ?? 0 };
        }),
        overdueMoreThan7Days: overdue.filter((s) => new Date(s.due).getTime() < weekAgo)
          .length,
      },
      listeningBySource: sourceCounts(reviewsToday),
      grammar: {
        answers: grammarToday.length,
        structures: [...structures.values()].sort(
          (a, b) => b.errors - a.errors || a.id.localeCompare(b.id),
        ),
      },
      wrongWords: [...wrong.values()]
        .sort((a, b) => b.times - a.times)
        .slice(0, WRONG_WORDS_LIMIT),
    },
    confusions: { today: confusions(reviewsToday), last30: confusions(reviews30) },
    aiActivities:
      options.include?.answers === false
        ? null
        : reportActivities(data.activities, date, dayOf),
    points: reportPoints(data.points, date),
    note: options.include?.note.trim().slice(0, NOTE_MAX) || null,
    extraReview: {
      today: {
        answers: extraToday.length,
        ratings: extraRatings,
        studyMinutes: minutesOf(
          within(
            data.sessions.filter((s) => s.mode === 'extra'),
            startedAt,
            1,
          ),
        ),
        listeningBySource: sourceCounts(extraToday),
      },
      last7: within(extra, extraAt, WEEK_DAYS).length,
      last30: within(extra, extraAt, MONTH_DAYS).length,
      updatesState: settings.extraUpdatesState,
    },
    currentStreak: streakEndingAt(activeDays, date),
    last7,
    last30,
    snapshot: { levels },
    weakWords,
    errorsByType: {
      today: errorCounts(reviewsToday, grammarToday),
      last30: errorCounts(reviews30, within(data.grammarReviews, answeredAt, MONTH_DAYS)),
    },
    settings: {
      newCardsPerDay: settings.newCardsPerDay,
      sessionMinutes: settings.sessionMinutes,
      competencies: settings.competencies,
      matching: settings.matching,
      extraPerDay: settings.extraPerDay,
      extraUpdatesState: settings.extraUpdatesState,
      writingGoalPerDay: data.writingGoalPerDay,
      hskAuto: {
        ...data.hskAuto,
        batch: HSK_AUTO_BATCH,
        targetLevel: null,
        nextWordsLevel: bandOf(nextWord?.level),
      },
      newWordsWaiting: activeLemmas.filter((l) => !isStarted(l)).length,
    },
    sync: {
      phase: options.syncPhase,
      active: SYNC_ACTIVE.includes(options.syncPhase),
      lastAt: data.lastSyncAt,
    },
  };

  report.metadata.warnings = warningsFor(report, data, {
    today,
    differentLevel: activeLemmas.filter(
      (l) =>
        l.hskLevel &&
        data.hsk.byZh.has(l.simplified) &&
        bandOf(l.hskLevel) !== levelOf(l),
    ).length,
    archivedStarted: data.lemmas.filter((l) => l.archived && isStarted(l)).length,
    unknownAudio30: sourceCounts(reviews30).unknown,
    imported30: reviews30.filter((r) => r.legacyId).length,
    longSessions30: within(regularSessions, startedAt, MONTH_DAYS).filter(
      (s) => sessionMs(s) > LONG_SESSION_MS,
    ).length,
    resetDay: data.srsResetAt ? dayOf(data.srsResetAt) : null,
  });
  return report;
}

/** Attività su cui si è lavorato nel giorno: titolo, domande a cui si è risposto e risposte. Il testo dell'AI non esce. */
function reportActivities(
  rows: readonly ShelvedActivity[],
  date: string,
  dayOf: DayKeyOf,
): ReportActivity[] {
  return rows.flatMap(({ activity: a, progress: p }) => {
    if (!p) return [];
    const answers = p.answers.filter((x) => dayOf(x.answeredAt) === date);
    const completed = !!p.completedAt && dayOf(p.completedAt) === date;
    if (!answers.length && !completed) return [];
    return [
      {
        title: [a.title.zh, a.title.it].filter(Boolean).join(' · '),
        kind: a.kind,
        completed,
        minutes: Math.round(p.ms / 60_000),
        words: a.words,
        answers: answers.flatMap((x) => {
          const q = a.questions.find((y) => y.id === x.questionId);
          if (!q) return [];
          const text = (choice: number) =>
            q.type === 'choice'
              ? (q.options[choice]?.text ?? '')
              : choice === 1
                ? 'Vero'
                : 'Falso';
          return [
            {
              question: q.it || q.zh || '',
              given: text(x.choice),
              expected: text(Number(q.answer)),
              correct: x.correct,
              ...(x.reason ? { reason: x.reason } : {}),
              ...(x.selfGrade ? { selfGrade: x.selfGrade } : {}),
            },
          ];
        }),
      },
    ];
  });
}

function reportPoints(points: DailyReportData['points'], date: string) {
  if (!points) return null;
  const day = points.days.find((d) => d.id === date);
  const { total, rows } = sumPoints(points.scored.filter((s) => s.day === date));
  return { total: Math.max(total, day?.points ?? 0), goal: day?.goal ?? null, rows };
}

function warningsFor(
  r: DailyReport,
  data: DailyReportData,
  x: {
    today: string;
    differentLevel: number;
    archivedStarted: number;
    unknownAudio30: number;
    imported30: number;
    longSessions30: number;
    resetDay: string | null;
  },
): ReportWarning[] {
  const out: ReportWarning[] = [];
  const add = (when: unknown, code: string, message: string) => {
    if (when) out.push({ code, message });
  };
  const { sessions, outcomes } = r.today;
  add(
    r.metadata.date !== x.today,
    'pastDate',
    `Resoconto di un giorno passato: scadenze, istantanea, punti deboli e impostazioni sono quelli del momento di generazione (${x.today}), non del ${r.metadata.date}.`,
  );
  add(
    sessions.openSessions,
    'openSessions',
    `Sessioni non chiuse oggi: ${sessions.openSessions}, con ${sessions.answersInOpenSessions} risposte. Le risposte sono contate, il loro tempo di studio no.`,
  );
  add(
    r.last30.openSessions > sessions.openSessions,
    'openSessions30',
    `Sessioni non chiuse negli ultimi 30 giorni: ${r.last30.openSessions}. I minuti di studio sono sottostimati.`,
  );
  add(
    x.longSessions30,
    'longSessions',
    `Sessioni chiuse di durata superiore a 3 ore negli ultimi 30 giorni: ${x.longSessions30}. Probabilmente sono rimaste aperte: i minuti di studio sono sovrastimati.`,
  );
  add(
    outcomes.answers > 0 && outcomes.smallSample,
    'smallSampleToday',
    `Campione piccolo oggi: ${outcomes.answers} risposte (meno di ${REPORT_MIN_SAMPLE}). Le percentuali del giorno sono solo indicative.`,
  );
  for (const w of [r.last7, r.last30])
    add(
      w.outcomes.smallSample,
      `smallSample${w.days}`,
      `Campione piccolo negli ultimi ${w.days} giorni: ${w.outcomes.answers} risposte. Percentuali omesse.`,
    );
  add(
    x.unknownAudio30,
    'unknownAudioSource',
    `Fonte audio sconosciuta per ${x.unknownAudio30} risposte di ascolto degli ultimi 30 giorni: sono precedenti alla registrazione della fonte.`,
  );
  add(
    x.imported30,
    'importedAnswers',
    `Risposte importate da Hanzi SRS negli ultimi 30 giorni: ${x.imported30}. Sono tutte attribuite al riconoscimento e senza tempo di risposta misurato.`,
  );
  add(
    x.resetDay,
    'srsReset',
    `Gli stati di ripasso sono stati azzerati il ${x.resetDay}: lo storico precedente su quel dispositivo non esiste più.`,
  );
  add(
    x.differentLevel,
    'differentLevel',
    `Parole con un livello scritto nella scheda diverso da quello della lista: ${x.differentLevel}. Qui vale il livello della lista.`,
  );
  add(
    x.archivedStarted,
    'archivedWords',
    `Parole studiate e poi archiviate: ${x.archivedStarted}. Le loro risposte sono contate, ma non sono nell’istantanea né nelle scadenze.`,
  );
  add(
    !data.audioLemmaIds.size && !data.recordedLemmaIds?.size && !data.syntheticVoice,
    'noListening',
    'Nessun audio importato, nessuna registrazione e nessuna voce cinese sul dispositivo (o voce sintetica spenta): l’app non propone l’ascolto. La padronanza conta l’ascolto come zero, quindi non supera l’86% e i diamanti non sono raggiungibili.',
  );
  add(
    r.today.due.nowNotSchedulable,
    'notSchedulable',
    `Ripassi scaduti che l’app non può proporre (modalità spenta, o senza audio o frase): ${r.today.due.nowNotSchedulable}.`,
  );
  add(
    !data.grammarCards,
    'noCatalog',
    'Catalogo della grammatica non disponibile: titoli e livelli delle strutture mancano.',
  );
  add(
    !r.sync.active,
    'syncOff',
    `Sincronizzazione non attiva (${r.sync.phase}): lo studio su altri dispositivi può mancare.`,
  );
  add(
    r.sync.active && r.sync.phase !== 'done',
    'syncPending',
    `Sincronizzazione attiva ma non completata al momento della generazione (${r.sync.phase}): possono mancare risposte di altri dispositivi.`,
  );
  return out;
}
