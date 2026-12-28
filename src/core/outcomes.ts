// Esiti delle risposte: le due sole definizioni usate nell'app, «ritenzione» (ricordato) e «qualità» (ricordato bene).
import type { Rating } from './model';

/** Ritenzione: la risposta è stata ricordata, anche con difficoltà (Difficile, Bene, Facile). */
export const isRemembered = (rating: Rating): boolean => rating >= 2;

/** Qualità: la risposta è stata ricordata bene (Bene, Facile). */
export const isWellRemembered = (rating: Rating): boolean => rating >= 3;

/** Percentuale intera; null se non ci sono risposte (mai una divisione per zero). */
export function percentOf(count: number, total: number): number | null {
  return total > 0 ? Math.round((count / total) * 100) : null;
}
