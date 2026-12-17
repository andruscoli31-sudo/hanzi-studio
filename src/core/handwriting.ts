// Scrittura a mano: funzioni pure per classificare gli errori di tratto, ordinare i candidati e valutare l'esito.
import type { Lemma } from './model';
import { parsePinyin, pinyinNormalize } from './pinyin';

/** Punto nello spazio del carattere (box 1024, come i dati dei tratti di hanzi-writer). */
export interface Point {
  x: number;
  y: number;
}

/** Dati di un carattere usati qui: la linea mediana di ogni tratto, nell'ordine corretto. */
export interface CharStrokes {
  char: string;
  medians: Point[][];
}

/** Tipo di errore su un tratto: ordine e direzione sono errori grafici (specifica, sezione Caratteri). */
export type StrokeErrorKind = 'order' | 'direction' | 'shape';

/** Esito di un carattere scritto. Nessun tratto disegnato viene conservato: solo i conteggi. */
export interface WrittenChar {
  char: string;
  strokeCount: number;
  completed: boolean;
  order: number;
  direction: number;
  shape: number;
  /** Tratti per cui è comparso il suggerimento (dopo HINT_AFTER_MISSES errori). */
  hints: number;
}

/** Esito di un esercizio di scrittura, salvato nella risposta (campo facoltativo, non indicizzato). */
export interface WritingOutcome {
  chars: WrittenChar[];
  correct: boolean;
  /** Vero se c'è almeno un errore di ordine o di direzione. */
  graphicError: boolean;
  /** Primi candidati del riconoscimento locale, per carattere. */
  candidates: string[][];
  /** Candidato scelto dallo studente, se ne ha scelto uno. */
  chosenCandidate?: string;
  /** Tempo del riconoscimento locale (ordinamento dei candidati), in millisecondi. */
  recognitionMs: number;
}

/** Dopo questo numero di errori sullo stesso tratto compare il suggerimento. */
export const HINT_AFTER_MISSES = 3;
/** Distanza media massima (box 1024) perché un tratto sbagliato conti come «tratto giusto ma fuori ordine». */
export const ORDER_MATCH_DISTANCE = 220;
/** Penalità per ogni tratto in più o in meno rispetto al candidato. */
const STROKE_COUNT_PENALTY = 350;
const SAMPLES = 16;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Ricampiona una linea in `n` punti equidistanti lungo il percorso. */
export function resample(points: readonly Point[], n = SAMPLES): Point[] {
  if (points.length === 0) return [];
  if (points.length === 1) return Array.from({ length: n }, () => ({ ...points[0] }));
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + dist(points[i - 1], points[i]));
  const total = lengths[lengths.length - 1];
  if (total === 0) return Array.from({ length: n }, () => ({ ...points[0] }));
  const out: Point[] = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const target = (total * k) / (n - 1);
    while (j < points.length - 1 && lengths[j] < target) j++;
    const span = lengths[j] - lengths[j - 1] || 1;
    const t = Math.min(1, Math.max(0, (target - lengths[j - 1]) / span));
    out.push({
      x: points[j - 1].x + (points[j].x - points[j - 1].x) * t,
      y: points[j - 1].y + (points[j].y - points[j - 1].y) * t,
    });
  }
  return out;
}

/** Distanza media tra due tratti, nella direzione in cui sono stati tracciati. */
export function strokeDistance(a: readonly Point[], b: readonly Point[]): number {
  const ra = resample(a);
  const rb = resample(b);
  if (ra.length === 0 || rb.length === 0) return Infinity;
  let sum = 0;
  for (let i = 0; i < ra.length; i++) sum += dist(ra[i], rb[i]);
  return sum / ra.length;
}

/**
 * Classifica un tratto rifiutato dal motore. `expected` è l'indice del tratto atteso.
 * - `direction`: il tratto atteso, ma tracciato al contrario;
 * - `order`: somiglia a un tratto successivo del carattere (giusto, ma fuori ordine);
 * - `shape`: non somiglia a nessun tratto rimasto.
 */
export function classifyMistake(
  drawn: readonly Point[],
  medians: readonly Point[][],
  expected: number,
  isBackwards = false,
): { kind: StrokeErrorKind; matched: number | null } {
  if (isBackwards) return { kind: 'direction', matched: expected };
  let best: number | null = null;
  let bestD = Infinity;
  for (let j = expected + 1; j < medians.length; j++) {
    const d = strokeDistance(drawn, medians[j]);
    if (d < bestD) {
      bestD = d;
      best = j;
    }
  }
  if (best !== null && bestD <= ORDER_MATCH_DISTANCE) {
    // Se il tratto atteso è vicino quanto quello successivo, non è un errore d'ordine.
    if (strokeDistance(drawn, medians[expected]) > bestD)
      return { kind: 'order', matched: best };
  }
  return { kind: 'shape', matched: null };
}

/**
 * Punteggio di somiglianza tra i tratti disegnati e un carattere (più basso = più simile).
 * Ogni tratto disegnato si abbina al tratto più vicino non ancora usato: l'ordine qui non conta,
 * perché lo verifica già il motore tratto per tratto.
 */
export function candidateScore(drawn: readonly Point[][], target: CharStrokes): number {
  if (drawn.length === 0) return Infinity;
  const free = target.medians.map((_, i) => i);
  let sum = 0;
  for (const stroke of drawn) {
    if (free.length === 0) {
      sum += STROKE_COUNT_PENALTY;
      continue;
    }
    let bi = 0;
    let bd = Infinity;
    free.forEach((idx, k) => {
      const d = strokeDistance(stroke, target.medians[idx]);
      if (d < bd) {
        bd = d;
        bi = k;
      }
    });
    sum += bd;
    free.splice(bi, 1);
  }
  sum += free.length * STROKE_COUNT_PENALTY;
  return sum / Math.max(drawn.length, target.medians.length);
}

/** I primi `n` candidati per i tratti disegnati, dal più simile; a parità vince l'ordine dell'elenco. */
export function rankCandidates(
  drawn: readonly Point[][],
  pool: readonly CharStrokes[],
  n = 3,
): { char: string; score: number }[] {
  const seen = new Set<string>();
  const scored: { char: string; score: number; i: number }[] = [];
  pool.forEach((c, i) => {
    if (seen.has(c.char)) return;
    seen.add(c.char);
    scored.push({ char: c.char, score: candidateScore(drawn, c), i });
  });
  return scored
    .filter((s) => Number.isFinite(s.score))
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .slice(0, n)
    .map(({ char, score }) => ({ char, score }));
}

/** Contatori vuoti per un carattere da scrivere. */
export function emptyWrittenChar(char: string, strokeCount: number): WrittenChar {
  return {
    char,
    strokeCount,
    completed: false,
    order: 0,
    direction: 0,
    shape: 0,
    hints: 0,
  };
}

/**
 * Esito complessivo: corretto solo se tutti i caratteri sono completati, senza errori di ordine o
 * di direzione e senza suggerimenti. Gli errori di forma (tratto ritentato) non rendono sbagliata
 * la risposta: il motore li ha già fatti ripetere.
 */
export function evaluateWriting(
  chars: readonly WrittenChar[],
): Pick<WritingOutcome, 'correct' | 'graphicError'> {
  const graphicError = chars.some((c) => c.order > 0 || c.direction > 0);
  const correct =
    chars.length > 0 && chars.every((c) => c.completed && c.hints === 0) && !graphicError;
  return { correct, graphicError };
}

/** Il candidato scelto è il carattere atteso? Senza scelta la risposta è null. */
export function compareCandidate(
  chosen: string | undefined,
  expected: string,
): boolean | null {
  if (!chosen) return null;
  return chosen === expected;
}

/** Caratteri da scrivere per un lemma: solo caratteri cinesi, nell'ordine. */
export function charsToWrite(simplified: string): string[] {
  return [...simplified].filter((ch) => /\p{Script=Han}/u.test(ch));
}

/**
 * Pinyin di ogni carattere che compare nell'archivio, per mostrarlo accanto ai candidati.
 * Vale prima il lemma di un solo carattere; altrimenti la sillaba nella stessa posizione.
 */
export function charPinyinMap(lemmas: readonly Lemma[]): Map<string, string> {
  const single = new Map<string, string>();
  const fromWords = new Map<string, string>();
  for (const l of lemmas) {
    const chars = [...l.simplified];
    if (chars.length === 1) {
      if (!single.has(chars[0]) && l.pinyin) single.set(chars[0], l.pinyin);
      continue;
    }
    const parsed = parsePinyin(l.pinyinNumeric || l.pinyin);
    const syllables = parsed.valid
      ? parsed.tokens
          .filter((t) => t.kind === 'syllable')
          .map((t) => pinyinNormalize(`${t.base}${t.tone ?? ''}`))
      : [];
    if (syllables.length !== chars.length) continue;
    chars.forEach((c, i) => {
      if (!fromWords.has(c)) fromWords.set(c, syllables[i]);
    });
  }
  for (const [c, p] of fromWords) if (!single.has(c)) single.set(c, p);
  return single;
}
