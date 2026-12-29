// Distanza tra le carte simili di una sessione: cambia solo l'ordine, mai quali carte ci sono.

/** Carte che si vogliono tra due parole simili (o tra due carte della stessa parola). */
export const SIMILAR_GAP = 5;

/** Un tratto che non deve ripetersi vicino: `distance` è la differenza di posizione desiderata. */
export interface SpacingKey {
  key: string;
  distance: number;
  /** Quanto pesa ogni posto mancante alla distanza desiderata. */
  weight: number;
}

/** Vantaggio di ciò che va messo ora, perché più avanti non ci sarebbe più posto per distanziarlo. */
const URGENT = 5;

/**
 * Riordina scegliendo a ogni posto la prima carta che rispetta le distanze. Se un gruppo è troppo grande
 * per la distanza piena, la sua diventa la massima possibile e le carte si spargono su tutta la sessione.
 */
export function spaceOut<T>(items: readonly T[], keysOf: (item: T) => SpacingKey[]): T[] {
  const n = items.length;
  if (n < 3) return [...items];
  const rows = items.map((item) => ({ item, keys: keysOf(item) }));
  const left = new Map<string, number>();
  for (const r of rows)
    for (const k of r.keys) left.set(k.key, (left.get(k.key) ?? 0) + 1);
  const reach = new Map<string, number>();
  for (const r of rows) {
    for (const k of r.keys) {
      const m = left.get(k.key)!;
      if (m > 1)
        reach.set(
          k.key,
          Math.min(k.distance, Math.max(1, Math.floor((n - 1) / (m - 1)))),
        );
    }
  }
  for (const r of rows) r.keys = r.keys.filter((k) => reach.has(k.key));

  const last = new Map<string, number>();
  const out: T[] = [];
  const pending = [...rows];
  for (let pos = 0; pos < n; pos++) {
    let best = 0;
    let bestCost = Infinity;
    for (let i = 0; i < pending.length; i++) {
      let cost = 0;
      let urgent = false;
      for (const k of pending[i].keys) {
        const d = reach.get(k.key)!;
        const seen = last.get(k.key);
        if (seen !== undefined) cost += k.weight * Math.max(0, d - (pos - seen));
        if (d > 1 && (left.get(k.key)! - 1) * d + 1 >= n - pos) urgent = true;
      }
      if (urgent) cost -= URGENT;
      if (cost < bestCost) {
        bestCost = cost;
        best = i;
        // Niente può costare meno di una carta urgente senza violazioni.
        if (cost <= -URGENT) break;
      }
    }
    const [chosen] = pending.splice(best, 1);
    out.push(chosen.item);
    for (const k of chosen.keys) {
      last.set(k.key, pos);
      left.set(k.key, left.get(k.key)! - 1);
    }
  }
  return out;
}

/** Quante posizioni separano la coppia più vicina che ha un tratto in comune (Infinity se non ce ne sono). */
export function closest<T>(items: readonly T[], alike: (a: T, b: T) => boolean): number {
  let min = Infinity;
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length && j - i < min; j++)
      if (alike(items[i], items[j])) min = j - i;
  return min;
}
