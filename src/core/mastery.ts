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

/** Tappe del colore graduale: rosso scuro → terracotta → ocra → verde alloro → oro (con più varietà che un semplice rosso-verde). */
const STOPS: [number, [number, number, number]][] = [
  [0, [122, 36, 36]],
  [0.3, [184, 92, 44]],
  [0.55, [196, 160, 58]],
  [0.8, [79, 136, 70]],
  [1, [212, 175, 55]],
];

function stopColor(ratio: number): [number, number, number] {
  const r = Math.min(1, Math.max(0, ratio));
  for (let i = 1; i < STOPS.length; i++) {
    const [b, cb] = STOPS[i];
    const [a, ca] = STOPS[i - 1];
    if (r <= b) {
      const f = (r - a) / (b - a);
      return [0, 1, 2].map((k) => Math.round(ca[k] + (cb[k] - ca[k]) * f)) as [
        number,
        number,
        number,
      ];
    }
  }
  return STOPS[STOPS.length - 1][1];
}

/** Colore graduale della carta da rosso scuro (0) a oro (1), passando per verde alloro. */
export function learningColor(ratio: number): string {
  const [r, g, b] = stopColor(ratio);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Colore del testo sulla carta: scuro sulle tinte chiare (ocra, verde alloro alto, oro). */
export function learningInk(ratio: number): string {
  const [r, g, b] = stopColor(ratio);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? '#1b1a19' : '#ffffff';
}
