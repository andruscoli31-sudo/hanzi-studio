// Ripassi fatti su più dispositivi: rimette in ordine le risposte di una stessa coppia e ricalcola lo stato con l'algoritmo di sempre.

/** Campi comuni agli stati di un lemma e di una struttura grammaticale. */
export interface MergeableState {
  id: string;
  lastReview: string | null;
  reps: number;
  lapses: number;
  stability: number;
  paramsVersion: string;
}
export interface MergeableReview<S> {
  id: string;
  rating: number;
  answeredAt: string;
  previousState: S | null;
  /** Le risposte importate dalla vecchia app non sono passate dal calcolo: restano come sono. */
  legacyId?: string;
}

export interface ReviewMerge<S, R> {
  state: S;
  /** Risposte il cui stato precedente è cambiato (serve all'annullamento). */
  reviews: R[];
}

/**
 * Lo stato viene davvero da quella risposta? Non basta la data: può arrivare da un dispositivo che non conosceva
 * ancora una risposta più vecchia. Con parametri di un'altra versione si guarda solo la data, per non riscrivere
 * la storia. La tolleranza copre i decimali, che cambiano da un browser all'altro.
 */
function comesFrom<S extends MergeableState>(actual: S, expected: S): boolean {
  if (actual.lastReview !== expected.lastReview) return false;
  if (actual.paramsVersion !== expected.paramsVersion) return true;
  return (
    actual.reps === expected.reps &&
    actual.lapses === expected.lapses &&
    Math.abs(actual.stability - expected.stability) <= expected.stability * 1e-4
  );
}

/**
 * `null` se la storia è già coerente: ogni risposta parte dallo stato lasciato da quella prima e lo stato
 * attuale viene dall'ultima. Altrimenti si ricalcola dal primo punto in cui la catena si spezza, in ordine
 * di data. Il risultato dipende solo dalle risposte, quindi due dispositivi arrivano allo stesso stato.
 */
export function mergeReviewHistory<
  S extends MergeableState,
  R extends MergeableReview<S>,
>(
  all: readonly R[],
  state: S | null,
  next: (previous: S | null, review: R, newId: () => string) => S,
): ReviewMerge<S, R> | null {
  const own = all
    .filter((r) => !r.legacyId)
    .sort((a, b) => a.answeredAt.localeCompare(b.answeredAt) || a.id.localeCompare(b.id));
  if (!own.length) return null;
  const newId = () => `s:${own[0].id}`;
  // Prima risposta il cui risultato non coincide con ciò da cui parte la successiva (o con lo stato attuale).
  const start = own.findIndex((r, i) => {
    const after = i + 1 < own.length ? own[i + 1].previousState : state;
    return !after || !comesFrom(after, next(r.previousState, r, newId));
  });
  if (start < 0) return null;

  let current = own[start].previousState;
  const reviews: R[] = [];
  for (let i = start; i < own.length; i++) {
    if (i > start) reviews.push({ ...own[i], previousState: current });
    const previous = current;
    current = next(previous, own[i], newId);
  }
  return { state: current as S, reviews };
}
