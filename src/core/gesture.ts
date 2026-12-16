// Riconoscimento dei gesti sulla scheda (solo se lo swipe è attivo): destra = Good, sinistra = Again, tocco = rivela.
export type Gesture = 'right' | 'left' | 'tap' | null;

export const SWIPE_MIN_PX = 60;
export const TAP_MAX_PX = 10;
export const TAP_MAX_MS = 400;

/** Classifica un movimento del dito a partire dallo spostamento (px) e dalla durata (ms). */
export function classifyGesture(dx: number, dy: number, ms: number): Gesture {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax >= SWIPE_MIN_PX && ax > ay * 1.5) return dx > 0 ? 'right' : 'left';
  if (ax <= TAP_MAX_PX && ay <= TAP_MAX_PX && ms <= TAP_MAX_MS) return 'tap';
  return null;
}
