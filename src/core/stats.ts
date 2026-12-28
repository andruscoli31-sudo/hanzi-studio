// Statistiche di base calcolate in locale: funzioni pure (niente React, niente database), con l'orologio passato come parametro.
import { HSK_LEVELS } from './model';
import type { Lemma, ReviewRecord, SrsState, StudySession } from './model';
import { isWellRemembered, percentOf } from './outcomes';
import { startOfLocalDay } from './studyQueue';

/** Numero minimo di prove sotto il quale la percentuale non si mostra ("dati insufficienti"). */
export const MIN_TRIALS_FOR_PERCENT = 20;
/** Quanti lemmi compaiono negli errori ricorrenti. */
export const RECURRING_ERRORS_LIMIT = 10;
/** Giorni della finestra «mese» (oggi compreso). */
export const MONTH_DAYS = 30;
/** Giorni della finestra «settimana» (oggi compreso). */
export const WEEK_DAYS = 7;

const MINUTE_MS = 60_000;

// ---- Date in fuso orario locale (quello del dispositivo, per l'utente Europe/Rome) ----

/** Sposta una data di N giorni di calendario locali, a mezzanotte (sicuro con l'ora legale). */
export function addLocalDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Chiave del giorno locale, nel formato AAAA-MM-GG. */
export function localDayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Primo giorno (mezzanotte locale) di una finestra di `days` giorni che finisce oggi compreso. */
export function windowStart(now: Date, days: number): Date {
  return addLocalDays(startOfLocalDay(now), -(days - 1));
}

/** Inizio e fine (esclusa) di una finestra di `days` giorni che finisce oggi compreso. */
function windowRange(now: Date, days: number): { from: number; to: number } {
  return {
    from: windowStart(now, days).getTime(),
    to: addLocalDays(startOfLocalDay(now), 1).getTime(),
  };
}

function inRange(iso: string, range: { from: number; to: number }): boolean {
  const t = new Date(iso).getTime();
  return t >= range.from && t < range.to;
}

// ---- 1. Riepilogo ----

export interface LemmaSummary {
  total: number;
  active: number;
  archived: number;
}

export function lemmaSummary(lemmas: readonly Lemma[]): LemmaSummary {
  let archived = 0;
  for (const lemma of lemmas) if (lemma.archived) archived += 1;
  return { total: lemmas.length, active: lemmas.length - archived, archived };
}

// ---- 2. Per livello HSK ----

export interface HskRow {
  /** 1–9 (HSK 3.0), oppure null per i lemmi senza livello. */
  level: number | null;
  total: number;
  /** Lemmi con almeno una competenza il cui stato di ripasso non è «nuovo». */
  learned: number;
}

/**
 * Lemmi attivi (non archiviati) per livello HSK 3.0 (1–9), più una riga per quelli senza livello.
 * «Appreso» = esiste almeno uno stato di ripasso del lemma con fase diversa da «nuova».
 * È un conteggio calcolato al momento: non esiste né si salva uno «stato del lemma» aggregato.
 */
export function hskBreakdown(
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
): { levels: HskRow[]; noLevel: HskRow } {
  const learnedIds = new Set<string>();
  for (const s of states) if (s.state !== 0) learnedIds.add(s.lemmaId);
  const levels: HskRow[] = HSK_LEVELS.map((level) => ({
    level,
    total: 0,
    learned: 0,
  }));
  const noLevel: HskRow = { level: null, total: 0, learned: 0 };
  for (const lemma of lemmas) {
    if (lemma.archived) continue;
    const row = lemma.hskLevel ? levels[lemma.hskLevel - 1] : noLevel;
    const target = row ?? noLevel;
    target.total += 1;
    if (learnedIds.has(lemma.id)) target.learned += 1;
  }
  return { levels, noLevel };
}

// ---- 3. Ripasso ----

export interface ReviewCounts {
  today: number;
  last7: number;
  last30: number;
}

/** Risposte registrate oggi, negli ultimi 7 e 30 giorni di calendario (oggi compreso). */
export function reviewCounts(
  reviews: readonly Pick<ReviewRecord, 'answeredAt'>[],
  now: Date,
): ReviewCounts {
  const today = windowRange(now, 1);
  const week = windowRange(now, WEEK_DAYS);
  const month = windowRange(now, MONTH_DAYS);
  const counts: ReviewCounts = { today: 0, last7: 0, last30: 0 };
  for (const r of reviews) {
    const t = new Date(r.answeredAt).getTime();
    if (t >= month.from && t < month.to) counts.last30 += 1;
    if (t >= week.from && t < week.to) counts.last7 += 1;
    if (t >= today.from && t < today.to) counts.today += 1;
  }
  return counts;
}

/** Qualità: risposte ricordate bene (Bene o Facile, vedi core/outcomes.ts). */
export interface Quality {
  trials: number;
  wellRemembered: number;
  /** Percentuale intera, oppure null se le prove sono meno della soglia di affidabilità. */
  percent: number | null;
}

/** Qualità: percentuale di risposte Bene o Facile negli ultimi 30 giorni; sotto la soglia di prove non si mostra. */
export function qualityLast30(
  reviews: readonly Pick<ReviewRecord, 'answeredAt' | 'rating'>[],
  now: Date,
  minTrials: number = MIN_TRIALS_FOR_PERCENT,
): Quality {
  const range = windowRange(now, MONTH_DAYS);
  let trials = 0;
  let wellRemembered = 0;
  for (const r of reviews) {
    if (!inRange(r.answeredAt, range)) continue;
    trials += 1;
    if (isWellRemembered(r.rating)) wellRemembered += 1;
  }
  const percent = trials >= minTrials ? percentOf(wellRemembered, trials) : null;
  return { trials, wellRemembered, percent };
}

export interface DueSummary {
  /** Carte già scadute (scadenza passata o adesso). */
  overdue: number;
  /** Carte con scadenza dopo adesso ed entro 7 giorni da adesso. */
  next7: number;
}

/**
 * Carte (coppie lemma-competenza) in scadenza. Le carte dei lemmi archiviati o non più presenti non contano.
 * Il limite dei 7 giorni è «adesso + 7 giorni di calendario», estremo incluso.
 */
export function dueSummary(
  states: readonly SrsState[],
  lemmas: readonly Lemma[],
  now: Date,
): DueSummary {
  const activeIds = new Set<string>();
  for (const l of lemmas) if (!l.archived) activeIds.add(l.id);
  const nowMs = now.getTime();
  const limit = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + WEEK_DAYS,
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
    now.getMilliseconds(),
  ).getTime();
  const summary: DueSummary = { overdue: 0, next7: 0 };
  for (const s of states) {
    if (!activeIds.has(s.lemmaId)) continue;
    const due = new Date(s.due).getTime();
    if (due <= nowMs) summary.overdue += 1;
    else if (due <= limit) summary.next7 += 1;
  }
  return summary;
}

// ---- 4. Costanza ----

/** Insieme dei giorni locali (AAAA-MM-GG) con almeno una risposta. */
function activeDayKeys(timestamps: readonly string[]): Set<string> {
  const days = new Set<string>();
  for (const iso of timestamps) days.add(localDayKey(new Date(iso)));
  return days;
}

/**
 * Giorni consecutivi di studio. Se oggi non c'è ancora nessuna risposta la serie non si spezza:
 * si conta da ieri (si interrompe solo quando passa un giorno intero senza studio).
 */
export function studyStreak(timestamps: readonly string[], now: Date): number {
  const days = activeDayKeys(timestamps);
  let cursor = startOfLocalDay(now);
  if (!days.has(localDayKey(cursor))) cursor = addLocalDays(cursor, -1);
  let streak = 0;
  while (days.has(localDayKey(cursor))) {
    streak += 1;
    cursor = addLocalDays(cursor, -1);
  }
  return streak;
}

export interface ActivityDay {
  /** Giorno locale AAAA-MM-GG. */
  date: string;
  /** Risposte di quel giorno. */
  count: number;
}

/** Un elemento per ognuno degli ultimi `days` giorni (dal più vecchio a oggi) con le risposte del giorno. */
export function activityGrid(
  timestamps: readonly string[],
  now: Date,
  days: number = MONTH_DAYS,
): ActivityDay[] {
  const counts = new Map<string, number>();
  for (const iso of timestamps) {
    const key = localDayKey(new Date(iso));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const first = windowStart(now, days);
  const grid: ActivityDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = localDayKey(addLocalDays(first, i));
    grid.push({ date, count: counts.get(date) ?? 0 });
  }
  return grid;
}

/** Giorni con almeno una risposta nella griglia. */
export function activeDaysIn(grid: readonly ActivityDay[]): number {
  let n = 0;
  for (const day of grid) if (day.count > 0) n += 1;
  return n;
}

// ---- 5. Tempo ----

/**
 * Minuti di studio degli ultimi 7 giorni (oggi compreso) dalle sessioni: conta solo quelle con fine,
 * assegnate al giorno di inizio. Durate negative (orologio cambiato) valgono zero.
 */
export function studyMinutesLast7(sessions: readonly StudySession[], now: Date): number {
  const range = windowRange(now, WEEK_DAYS);
  let ms = 0;
  for (const s of sessions) {
    if (!s.endedAt || !inRange(s.startedAt, range)) continue;
    const duration = new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime();
    if (Number.isFinite(duration) && duration > 0) ms += duration;
  }
  return Math.round(ms / MINUTE_MS);
}

// ---- 6. Errori ricorrenti ----

export interface RecurringError {
  lemmaId: string;
  /** Risposte «Di nuovo» negli ultimi 30 giorni. */
  again: number;
}

/**
 * I lemmi con più risposte «Di nuovo» (rating 1) negli ultimi 30 giorni, al massimo `limit`.
 * A parità vince l'errore più recente, poi l'id (ordine stabile). Lista vuota se non ci sono errori.
 */
export function recurringErrors(
  reviews: readonly Pick<ReviewRecord, 'lemmaId' | 'rating' | 'answeredAt'>[],
  now: Date,
  limit: number = RECURRING_ERRORS_LIMIT,
): RecurringError[] {
  const range = windowRange(now, MONTH_DAYS);
  const byLemma = new Map<string, { again: number; last: string }>();
  for (const r of reviews) {
    if (r.rating !== 1 || !inRange(r.answeredAt, range)) continue;
    const entry = byLemma.get(r.lemmaId);
    if (entry) {
      entry.again += 1;
      if (r.answeredAt > entry.last) entry.last = r.answeredAt;
    } else {
      byLemma.set(r.lemmaId, { again: 1, last: r.answeredAt });
    }
  }
  return [...byLemma.entries()]
    .sort(
      ([ia, a], [ib, b]) =>
        b.again - a.again || b.last.localeCompare(a.last) || ia.localeCompare(ib),
    )
    .slice(0, limit)
    .map(([lemmaId, { again }]) => ({ lemmaId, again }));
}

// ---- Insieme ----

export interface StatsInput {
  lemmas: readonly Lemma[];
  states: readonly SrsState[];
  /** Risposte degli ultimi 30 giorni (bastano quelle). */
  reviews: readonly ReviewRecord[];
  /** Data di tutte le risposte (solo i timestamp ISO): serve alla serie di giorni consecutivi. */
  reviewTimestamps: readonly string[];
  /** Sessioni degli ultimi 7 giorni (bastano quelle). */
  sessions: readonly StudySession[];
  /** Revisioni extra (ripasso infinito) degli ultimi 30 giorni, non annullate. */
  extra?: readonly { at: string }[];
  /** Date delle contestazioni della produzione scritta (ultimi 30 giorni). */
  contests?: readonly string[];
}

export interface ProductionSummary {
  /** Risposte di produzione scritta negli ultimi 30 giorni, per esito. */
  total: number;
  correct: number;
  wrong: number;
  unverified: number;
  contests: number;
}

/** Produzione scritta degli ultimi 30 giorni: esiti e contestazioni. */
export function productionSummary(
  reviews: readonly ReviewRecord[],
  contests: readonly string[],
  now: Date,
): ProductionSummary {
  const month = windowRange(now, MONTH_DAYS);
  const inMonth = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= month.from && t < month.to;
  };
  const out: ProductionSummary = {
    total: 0,
    correct: 0,
    wrong: 0,
    unverified: 0,
    contests: 0,
  };
  for (const r of reviews) {
    if (r.competency !== 'production' || !inMonth(r.answeredAt)) continue;
    out.total += 1;
    const v = r.production?.verdict;
    if (v === 'correct') out.correct += 1;
    else if (v === 'unverified') out.unverified += 1;
    else if (v === 'wrong') out.wrong += 1;
  }
  out.contests = contests.filter(inMonth).length;
  return out;
}

export interface StatsSummary {
  /** Lemmi con almeno un «Di nuovo» negli ultimi 30 giorni (senza tetto: il riquadro «da recuperare» li conta tutti). */
  toRecoverIds: string[];
  lemmas: LemmaSummary;
  hsk: ReturnType<typeof hskBreakdown>;
  counts: ReviewCounts;
  quality: Quality;
  due: DueSummary;
  streak: number;
  grid: ActivityDay[];
  activeDays: number;
  minutes7: number;
  errors: RecurringError[];
  /** Revisioni extra (ripasso infinito), contate a parte dalle risposte regolari. */
  extra: ReviewCounts;
  production: ProductionSummary;
}

export function computeStats(input: StatsInput, now: Date): StatsSummary {
  const grid = activityGrid(input.reviewTimestamps, now);
  return {
    toRecoverIds: [
      ...new Set(input.reviews.filter((r) => r.rating === 1).map((r) => r.lemmaId)),
    ],
    lemmas: lemmaSummary(input.lemmas),
    hsk: hskBreakdown(input.lemmas, input.states),
    counts: reviewCounts(input.reviews, now),
    quality: qualityLast30(input.reviews, now),
    due: dueSummary(input.states, input.lemmas, now),
    streak: studyStreak(input.reviewTimestamps, now),
    grid,
    activeDays: activeDaysIn(grid),
    minutes7: studyMinutesLast7(input.sessions, now),
    errors: recurringErrors(input.reviews, now),
    extra: reviewCounts(
      (input.extra ?? []).map((e) => ({ answeredAt: e.at })),
      now,
    ),
    production: productionSummary(input.reviews, input.contests ?? [], now),
  };
}
