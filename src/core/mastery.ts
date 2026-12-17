// Padronanza di una parola per il colore della carta: non studiata, dal rosso scuro al verde alloro, diamante.
import { COMPETENCIES } from './model';
import type { Competency, SrsState } from './model';

/** Stabilità (giorni) che vale una competenza piena per il colore graduale. */
export const MASTERY_TARGET_DAYS = 60;
/** Stabilità minima, in ogni competenza e in fase di ripasso, per il diamante. */
export const DIAMOND_DAYS = 180;

export type Mastery =
  { kind: 'none' } | { kind: 'learning'; ratio: number } | { kind: 'diamond' };

type Slice = Pick<SrsState, 'competency' | 'stability' | 'state'>;

/**
 * Nessuno stato: non avviata. Diamante: ogni competenza in fase di ripasso con stabilità ≥ DIAMOND_DAYS.
 * Altrimenti la media delle competenze, ognuna pesata fino a MASTERY_TARGET_DAYS; le competenze mancanti valgono 0.
 */
export function masteryOf(states: readonly Slice[]): Mastery {
  if (states.length === 0) return { kind: 'none' };
  const byCompetency = new Map<Competency, Slice>();
  for (const s of states) byCompetency.set(s.competency, s);
  const isDiamond = COMPETENCIES.every((c) => {
    const s = byCompetency.get(c);
    return s !== undefined && s.state === 2 && s.stability >= DIAMOND_DAYS;
  });
  if (isDiamond) return { kind: 'diamond' };
  const sum = COMPETENCIES.reduce((acc, c) => {
    const s = byCompetency.get(c);
    return acc + (s ? Math.min(1, s.stability / MASTERY_TARGET_DAYS) : 0);
  }, 0);
  return { kind: 'learning', ratio: sum / COMPETENCIES.length };
}

const RED: [number, number, number] = [90, 20, 20];
const LAUREL: [number, number, number] = [79, 122, 46];

/** Colore graduale da rosso scuro (0) a verde alloro (1). */
export function learningColor(ratio: number): string {
  const r = Math.min(1, Math.max(0, ratio));
  const mix = RED.map((v, i) => Math.round(v + (LAUREL[i] - v) * r));
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
}
