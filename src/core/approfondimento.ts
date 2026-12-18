// Esiti per competenza, usati dal grafico di ritenzione in Statistiche (funzione pura).
import { COMPETENCIES } from './model';
import type { Competency, ReviewRecord } from './model';

export interface CompetencyAccuracy {
  competency: Competency;
  total: number;
  /** Risposte Bene o Facile (voto 3 o 4). */
  good: number;
  percent: number;
}

/** Esiti per competenza (solo quelle con almeno una risposta), nell'ordine standard. */
export function accuracyByCompetency(
  reviews: readonly Pick<ReviewRecord, 'competency' | 'rating'>[],
): CompetencyAccuracy[] {
  const totals = new Map<Competency, { total: number; good: number }>();
  for (const r of reviews) {
    const row = totals.get(r.competency) ?? { total: 0, good: 0 };
    row.total += 1;
    if (r.rating >= 3) row.good += 1;
    totals.set(r.competency, row);
  }
  return COMPETENCIES.filter((c) => totals.has(c)).map((c) => {
    const row = totals.get(c)!;
    return {
      competency: c,
      total: row.total,
      good: row.good,
      percent: Math.round((row.good * 100) / row.total),
    };
  });
}
