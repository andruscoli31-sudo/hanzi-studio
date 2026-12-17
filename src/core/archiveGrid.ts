// Griglia dell'archivio: colonne e zoom (dimensione della carta) e colore neutro scelto dall'id della parola.
export const GRID_ROWS = 3;
export const CARD_REM_MIN = 6;
export const CARD_REM_MAX = 16;
export const CARD_REM_DEFAULT = 9;

/** Numero di colonne per un elenco di `count` carte distribuite su `rows` righe. */
export function columnCount(count: number, rows = GRID_ROWS): number {
  return count === 0 ? 0 : Math.ceil(count / rows);
}

/** Tiene la dimensione della carta (in rem) dentro i limiti dello zoom. */
export function clampCardRem(value: number): number {
  return Math.min(CARD_REM_MAX, Math.max(CARD_REM_MIN, value));
}

/** Nuova dimensione durante un pizzico: rapporto tra la distanza attuale e quella iniziale delle dita. */
export function pinchCardRem(startRem: number, startDist: number, dist: number): number {
  if (startDist <= 0) return startRem;
  return clampCardRem(startRem * (dist / startDist));
}

const TINTS = ['#4d3c34', '#36523f', '#474a3e', '#533b37', '#2f3d4a'];

/** Colore della carta: sempre lo stesso per la stessa parola, senza significato nascosto. */
export function cardTint(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
}
