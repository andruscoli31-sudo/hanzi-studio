// Riconoscitore della scrittura «classica» (porting dalla vecchia app Hanzi): confronto dei tratti disegnati con le linee mediane, senza server.
import type { CharStrokes, Point } from './handwriting';

/** Punti per tratto dopo il ricampionamento a distanza uguale (come nella vecchia app). */
export const CLASSIC_SAMPLES = 5;
/**
 * I dati di hanzi-writer hanno l'asse y verso l'alto; sullo schermo è verso il basso.
 * La vecchia app lo rovesciava (y' = 900 - y) quando costruiva i modelli: senza, i tratti verticali o obliqui si leggono al contrario.
 */
export const MODEL_Y_FLIP = 900;

/** Costo di un tratto in più o in meno nell'allineamento. */
const GAP = 0.35;
/** Scarto massimo rispetto al primo candidato perché un esito sia «incerto» e non «errato». */
export const CLASSIC_INCERTO_GAP = 0.03;

type Stroke = [number, number][];

/** Ricampiona un tratto in CLASSIC_SAMPLES punti equidistanti lungo la linea. */
export function resampleStroke(points: readonly Point[]): Stroke {
  const P = points.map((p) => [p.x, p.y] as [number, number]);
  if (P.length === 0) return [];
  const L = [0];
  for (let i = 1; i < P.length; i++)
    L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const total = L[L.length - 1];
  const out: Stroke = [];
  let i = 0;
  for (let k = 0; k < CLASSIC_SAMPLES; k++) {
    const t = (total * k) / (CLASSIC_SAMPLES - 1);
    while (i < P.length - 2 && L[i + 1] < t) i++;
    const a = P[i];
    const j = Math.min(i + 1, P.length - 1);
    const b = P[j];
    const span = L[j] - L[i];
    const f = span > 0 ? Math.min(1, Math.max(0, (t - L[i]) / span)) : 0;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

/** Centra e scala tutti i tratti nel quadrato unitario (conta la forma, non la grandezza). */
export function normalizeStrokes(strokes: Stroke[]): Stroke[] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const s of strokes)
    for (const [x, y] of s) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  const sc = Math.max(x1 - x0, y1 - y0) || 1;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return strokes.map((s) =>
    s.map(([x, y]) => [(x - cx) / sc + 0.5, (y - cy) / sc + 0.5] as [number, number]),
  );
}

/** Forma di un carattere: tratti ricampionati e normalizzati insieme. */
export function shapeOf(strokes: readonly (readonly Point[])[]): Stroke[] {
  return normalizeStrokes(strokes.map((s) => resampleStroke(s)));
}

const d2 = (a: [number, number], b: [number, number]) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Distanza tra due tratti; un tratto disegnato al contrario costa un po' di più. */
function strokeCost(a: Stroke, b: Stroke): number {
  let d = 0;
  let r = 0;
  const n = CLASSIC_SAMPLES;
  for (let k = 0; k < n; k++) {
    d += d2(a[k], b[k]);
    r += d2(a[k], b[n - 1 - k]);
  }
  return Math.min(d, r + 0.5) / n;
}

/** Allineamento nell'ordine dei tratti (programmazione dinamica). Costo medio per tratto. */
function alignCost(drawn: Stroke[], model: Stroke[]): number {
  const n = drawn.length;
  const m = model.length;
  const W = m + 1;
  const D = new Float64Array((n + 1) * W);
  for (let i = 1; i <= n; i++) D[i * W] = i * GAP;
  for (let j = 1; j <= m; j++) D[j] = j * GAP;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      D[i * W + j] = Math.min(
        D[(i - 1) * W + j - 1] + strokeCost(drawn[i - 1], model[j - 1]),
        D[(i - 1) * W + j] + GAP,
        D[i * W + j - 1] + GAP,
      );
  return D[n * W + m] / Math.max(n, m);
}

export interface ClassicRank {
  /** Candidati dal più simile. */
  ranked: { char: string; score: number }[];
  /** Posizione del carattere atteso (-1 se non è nel modello). */
  rank: number;
  /** Scarto tra il carattere atteso e il primo candidato. */
  gap: number;
}

/** Confronta i tratti disegnati con tutti i modelli vicini per numero di tratti. */
export function classicRank(
  drawn: readonly (readonly Point[])[],
  pool: readonly CharStrokes[],
  target: string,
): ClassicRank {
  const n = drawn.length;
  if (n === 0) return { ranked: [], rank: -1, gap: 1 };
  const tol = n > 8 ? 3 : 2;
  const shape = shapeOf(drawn);
  const seen = new Set<string>();
  const scored: { char: string; score: number }[] = [];
  for (const c of pool) {
    if (seen.has(c.char)) continue;
    seen.add(c.char);
    if (Math.abs(c.medians.length - n) > tol && c.char !== target) continue;
    const model = normalizeStrokes(
      c.medians.map((m) =>
        resampleStroke(m.map((p) => ({ x: p.x, y: MODEL_Y_FLIP - p.y }))),
      ),
    );
    scored.push({ char: c.char, score: alignCost(shape, model) });
  }
  scored.sort((a, b) => a.score - b.score);
  const rank = scored.findIndex((s) => s.char === target);
  const gap = rank < 0 ? 1 : scored[rank].score - scored[0].score;
  return { ranked: scored, rank, gap };
}

/** Esito di un carattere: ok = primo; incerto = nei primi 5 e quasi a pari; altrimenti errato. */
export function classicVerdict(r: ClassicRank): 'ok' | 'inc' | 'no' {
  if (r.rank === 0) return 'ok';
  if (r.rank > 0 && r.rank < 5 && r.gap <= CLASSIC_INCERTO_GAP) return 'inc';
  return 'no';
}
