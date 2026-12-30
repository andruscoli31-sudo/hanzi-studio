// Home: serie di giorni e parole incontrate oggi.
import { dayKey } from './day';
import { startOfLocalDay } from './studyQueue';

/**
 * Giorni di fila con almeno una risposta. Se oggi non c'è ancora nulla la serie non si è rotta: si conta
 * da ieri in giù.
 */
export function streakDays(timestamps: readonly string[], now: Date): number {
  const days = new Set<string>();
  for (const ts of timestamps) {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) days.add(dayKey(d));
  }
  const cursor = startOfLocalDay(now);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(dayKey(cursor))) {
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
}
