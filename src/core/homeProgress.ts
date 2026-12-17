// Home: serie di giorni, obiettivi del giorno (nuove parole, ripassi, scrittura) e avanzamento dell'anello.
import { startOfLocalDay } from './studyQueue';

export const SETTING_WRITING_GOAL = 'goals.writingPerDay';
export const WRITING_GOAL = { min: 0, max: 200, default: 10 } as const;

/** Chiave del giorno locale, per contare i giorni distinti senza fusi orari di mezzo. */
export function localDayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/**
 * Giorni di fila con almeno una risposta. Se oggi non c'è ancora nulla la serie non si è rotta: si conta
 * da ieri in giù.
 */
export function streakDays(timestamps: readonly string[], now: Date): number {
  const days = new Set<string>();
  for (const ts of timestamps) {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) days.add(localDayKey(d));
  }
  const cursor = startOfLocalDay(now);
  if (!days.has(localDayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(localDayKey(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

export interface HomeProgress {
  /** Parole introdotte oggi (prima risposta di oggi). */
  learnedToday: number;
  /** Parole già conosciute ripassate oggi. */
  consolidatedToday: number;
  /** Risposte di oggi sulle parole già conosciute (non alle prime introduzioni). */
  reviewsToday: number;
  /** Esercizi di scrittura fatti oggi. */
  writingToday: number;
}

export interface GoalInputs {
  newTarget: number;
  /** Ripassi che la coda del giorno prevede (scaduti, errori, fragili). */
  reviewTarget: number;
  writingTarget: number;
}

export interface Goal {
  key: 'new' | 'review' | 'writing';
  done: number;
  target: number;
}

/** Tre obiettivi del giorno; il conteggio fatto non supera il target (per l'anello). */
export function dailyGoals(inputs: GoalInputs, progress: HomeProgress): Goal[] {
  return [
    { key: 'new', done: progress.learnedToday, target: inputs.newTarget },
    { key: 'review', done: progress.reviewsToday, target: inputs.reviewTarget },
    { key: 'writing', done: progress.writingToday, target: inputs.writingTarget },
  ];
}

/** Quota completata dell'anello, da 0 a 1: ogni obiettivo pesa per il suo target, e il fatto è limitato al target. */
export function ringFraction(goals: readonly Goal[]): number {
  const total = goals.reduce((sum, g) => sum + g.target, 0);
  if (total <= 0) return 0;
  const done = goals.reduce((sum, g) => sum + Math.min(g.done, g.target), 0);
  return Math.min(1, done / total);
}

/** Valore dell'obiettivo di scrittura dalle impostazioni, con i limiti e il predefinito. */
export function readWritingGoal(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return WRITING_GOAL.default;
  return Math.min(WRITING_GOAL.max, Math.max(WRITING_GOAL.min, Math.round(n)));
}
