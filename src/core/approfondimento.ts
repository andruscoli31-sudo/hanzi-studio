// Dati dei grafici di Approfondimento: esiti per competenza e geometria delle barre SVG (funzioni pure, senza librerie).
import { COMPETENCIES } from './model';
import type { Competency, ReviewRecord } from './model';
import { isRemembered, isWellRemembered, percentOf } from './outcomes';

export interface CompetencyOutcomes {
  competency: Competency;
  total: number;
  /** Percentuale ricordata, anche con difficoltà (voto 2, 3 o 4). */
  retention: number;
  /** Percentuale ricordata bene (voto 3 o 4). */
  quality: number;
}

/** Esiti per competenza (solo quelle con almeno una risposta), nell'ordine standard. */
export function outcomesByCompetency(
  reviews: readonly Pick<ReviewRecord, 'competency' | 'rating'>[],
): CompetencyOutcomes[] {
  return COMPETENCIES.flatMap((competency) => {
    const ratings = reviews
      .filter((r) => r.competency === competency)
      .map((r) => r.rating);
    const total = ratings.length;
    if (!total) return [];
    return [
      {
        competency,
        total,
        retention: percentOf(ratings.filter(isRemembered).length, total)!,
        quality: percentOf(ratings.filter(isWellRemembered).length, total)!,
      },
    ];
  });
}

/** Barre verticali: altezza proporzionale al massimo, con un minimo visibile per i valori positivi. */
export function barHeights(values: readonly number[], maxHeight: number): number[] {
  const max = Math.max(1, ...values);
  return values.map((v) => (v > 0 ? Math.max(2, Math.round((v / max) * maxHeight)) : 0));
}
