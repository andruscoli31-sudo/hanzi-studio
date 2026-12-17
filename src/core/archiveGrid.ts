// Griglia dell'archivio: zoom = numero di righe (zoom out più righe, zoom in meno righe e carte più grandi).
export const ROWS_MIN = 2;
export const ROWS_MAX = 10;
export const ROWS_DEFAULT = 3;
const CARD_REM_AT_3_ROWS = 9;
export const CARD_REM_MIN = 2.4;
export const CARD_REM_MAX = 14;

/** Numero di colonne per `count` carte distribuite su `rows` righe. */
export function columnCount(count: number, rows: number): number {
  return count === 0 ? 0 : Math.ceil(count / rows);
}

/** Righe intere, dentro i limiti dello zoom. */
export function clampRows(n: number): number {
  return Math.min(ROWS_MAX, Math.max(ROWS_MIN, Math.round(n)));
}

/** Dimensione della carta (rem): con meno righe le carte sono più grandi. */
export function cardRemForRows(rows: number): number {
  const r = (CARD_REM_AT_3_ROWS * 3) / clampRows(rows);
  return Math.min(CARD_REM_MAX, Math.max(CARD_REM_MIN, r));
}

/** Pizzico: dita che si allontanano = zoom in = meno righe. */
export function rowsForPinch(startRows: number, startDist: number, dist: number): number {
  if (startDist <= 0 || dist <= 0) return startRows;
  return clampRows((startRows * startDist) / dist);
}
