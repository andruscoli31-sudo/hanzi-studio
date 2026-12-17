// Dati dei grafici di Statistiche (P2): ripassi per giorno con esito, e serie per le barre. Funzioni pure, senza I/O.
import type { ReviewRecord } from './model';
import { localDayKey } from './stats';

export interface DayOutcome {
  /** Giorno locale AAAA-MM-GG. */
  date: string;
  /** Ricordate: Bene o Facile (voto 2–4 in questa scala). */
  remembered: number;
  /** Non ricordate: Di nuovo. */
  forgotten: number;
}

/** Esiti per giorno degli ultimi `days` giorni (il primo ripasso di una carta nuova conta come gli altri). */
export function dailyOutcomes(
  reviews: readonly Pick<ReviewRecord, 'answeredAt' | 'rating'>[],
  now: Date,
  days = 14,
): DayOutcome[] {
  const out: DayOutcome[] = [];
  const index = new Map<string, DayOutcome>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const row: DayOutcome = { date: localDayKey(d), remembered: 0, forgotten: 0 };
    out.push(row);
    index.set(row.date, row);
  }
  for (const r of reviews) {
    const row = index.get(localDayKey(new Date(r.answeredAt)));
    if (!row) continue;
    if (r.rating === 1) row.forgotten += 1;
    else row.remembered += 1;
  }
  return out;
}

/** Percentuale in testo; «–» quando non ci sono risposte. */
export function percentText(good: number, total: number): string {
  return total > 0 ? `${Math.round((good * 100) / total)}%` : '–';
}
