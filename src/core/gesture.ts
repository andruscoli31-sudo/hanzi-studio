// Gesti sulla scheda del ripasso: swipe in diagonale a quattro direzioni (un voto per direzione) e tocco per girare.
import type { Rating } from './model';

/** Le quattro direzioni: sinistra/destra più basso/alto (l = left, r = right, b = basso, t = alto). */
export const SWIPE_DIRECTIONS = ['lb', 'lt', 'rb', 'rt'] as const;
export type SwipeDirection = (typeof SWIPE_DIRECTIONS)[number];

/** Il voto assegnato a ogni direzione. */
export type SwipeMap = Record<SwipeDirection, Rating>;

/** Predefinito: sinistra-basso = Non la so (1), sinistra-alto = Difficile (2), destra-basso = Bene (3), destra-alto = Facile (4). */
export const DEFAULT_SWIPE_MAP: SwipeMap = { lb: 1, lt: 2, rb: 3, rt: 4 };

/** Soglia in pixel dello spostamento orizzontale (come `D.set.swipe` della vecchia app); quella verticale è 2/3. */
export const SWIPE_THRESHOLD = { min: 50, max: 160, step: 10, default: 90 } as const;

/** Sotto questa distanza (px) un gesto è un tocco e non uno swipe. */
export const TAP_MAX_PX = 10;

/** Direzione dello swipe per uno spostamento del dito (dy positivo = verso il basso), o null se è troppo corto. */
export function swipeDirection(
  dx: number,
  dy: number,
  threshold: number = SWIPE_THRESHOLD.default,
): SwipeDirection | null {
  if (Math.abs(dx) < threshold || Math.abs(dy) < (threshold * 2) / 3) return null;
  return `${dx < 0 ? 'l' : 'r'}${dy > 0 ? 'b' : 't'}`;
}

/** Voto per uno swipe, secondo la mappa scelta; null se lo spostamento non basta. */
export function swipeRating(
  dx: number,
  dy: number,
  threshold: number = SWIPE_THRESHOLD.default,
  map: SwipeMap = DEFAULT_SWIPE_MAP,
): Rating | null {
  const direction = swipeDirection(dx, dy, threshold);
  return direction ? map[direction] : null;
}

/** Un gesto che non si è mosso oltre la tolleranza è un tocco (serve a non girare la carta dopo uno swipe). */
export function isTapMove(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) <= TAP_MAX_PX;
}

const isRating = (v: unknown): v is Rating => v === 1 || v === 2 || v === 3 || v === 4;

/** Mappa salvata nelle impostazioni: ogni direzione senza un voto valido torna al predefinito. */
export function cleanSwipeMap(value: unknown): SwipeMap {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<
    string,
    unknown
  >;
  const out = { ...DEFAULT_SWIPE_MAP };
  for (const d of SWIPE_DIRECTIONS) {
    const v = raw[d];
    if (isRating(v)) out[d] = v;
  }
  return out;
}
