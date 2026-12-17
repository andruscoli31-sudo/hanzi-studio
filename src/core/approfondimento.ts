// Dati dei grafici di Approfondimento: esiti per competenza e geometria delle barre SVG (funzioni pure, senza librerie).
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

/** Barre verticali: altezza proporzionale al massimo, con un minimo visibile per i valori positivi. */
export function barHeights(values: readonly number[], maxHeight: number): number[] {
  const max = Math.max(1, ...values);
  return values.map((v) => (v > 0 ? Math.max(2, Math.round((v / max) * maxHeight)) : 0));
}
