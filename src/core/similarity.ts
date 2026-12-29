// Parole simili: un carattere in comune, un significato uguale o una relazione salvata. Serve solo a distanziarle nella sessione.
import type { Lemma } from './model';
import { hanCharacters } from './relations';

/** Caratteri che da soli non rendono simili due parole: suffissi, particelle e prefissi molto comuni. */
export const COMMON_CHARS = new Set('的了着过地得子儿头们个第一不');
/** Oltre questa quota di parole dell'archivio (e almeno `COMMON_MIN`), un carattere dice poco. */
export const COMMON_SHARE = 0.04;
export const COMMON_MIN = 30;

/** Parole vuote dei significati: articoli, preposizioni e segnaposto dei dizionari. */
const STOP = new Set(
  (
    'il lo la i gli le l un uno una di del dello della dei degli delle da dal dalla in nel nella a al alla ' +
    'con su sul per tra fra e o qualcuno qualcosa qcn qcs qn qc essere si the a an to of be sb sth and or'
  ).split(' '),
);

/** Sensi di un significato scritto a mano, ridotti a parole utili: «(il) maestro, insegnante» → maestro | insegnante. */
export function meaningSenses(meanings: readonly string[]): string[] {
  const out = new Set<string>();
  for (const m of meanings) {
    for (const part of m
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
      .split(/[,;/|]/)) {
      const words = part.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      const useful = words.filter((w) => !STOP.has(w));
      if (useful.length) out.add(useful.sort().join(' '));
    }
  }
  return [...out];
}

/** Coppie di parole legate da una relazione salvata o già confuse tra loro (id dei lemmi). */
export type SimilarPair = readonly [string, string];

export interface Similarity {
  /** Chiavi del lemma: due parole sono simili se ne hanno almeno una in comune. */
  keysOf(lemmaId: string): readonly string[];
  similar(a: string, b: string): boolean;
}

export function buildSimilarity(
  lemmas: readonly Lemma[],
  pairs: readonly SimilarPair[] = [],
): Similarity {
  const byId = new Map(lemmas.map((l) => [l.id, l]));
  const count = new Map<string, number>();
  for (const l of lemmas)
    for (const c of hanCharacters(l.simplified)) count.set(c, (count.get(c) ?? 0) + 1);
  const limit = Math.max(COMMON_MIN, lemmas.length * COMMON_SHARE);
  const paired = new Map<string, string[]>();
  for (const [a, b] of pairs) {
    if (a === b) continue;
    const key = `r:${[a, b].sort().join('|')}`;
    paired.set(a, [...(paired.get(a) ?? []), key]);
    paired.set(b, [...(paired.get(b) ?? []), key]);
  }
  const cache = new Map<string, string[]>();
  const keysOf = (id: string): string[] => {
    const known = cache.get(id);
    if (known) return known;
    const l = byId.get(id);
    const keys = !l
      ? []
      : [
          ...hanCharacters(l.simplified)
            .filter((c) => !COMMON_CHARS.has(c) && (count.get(c) ?? 0) <= limit)
            .map((c) => `c:${c}`),
          ...meaningSenses(l.meaningsIt.length ? l.meaningsIt : l.meaningsEn).map(
            (m) => `m:${m}`,
          ),
          ...(paired.get(id) ?? []),
        ];
    cache.set(id, keys);
    return keys;
  };
  return {
    keysOf,
    similar: (a, b) => {
      if (a === b) return true;
      const other = new Set(keysOf(b));
      return keysOf(a).some((k) => other.has(k));
    },
  };
}

/** Parole più simili a una data, per proporle come «confusa con»: più tratti in comune = prima. */
export function mostSimilar(
  target: Lemma,
  lemmas: readonly Lemma[],
  similarity: Similarity,
  count = 4,
): Lemma[] {
  const mine = new Set(similarity.keysOf(target.id));
  const chars = new Set(hanCharacters(target.simplified));
  const score = (l: Lemma) => {
    const shared = similarity.keysOf(l.id).filter((k) => mine.has(k));
    // Una coppia già confusa o collegata pesa più di un carattere in comune.
    const weight = shared.reduce((n, k) => n + (k.startsWith('r:') ? 4 : 2), 0);
    if (!weight) return 0;
    const sameLength = [...l.simplified].length === [...target.simplified].length;
    const overlap = hanCharacters(l.simplified).filter((c) => chars.has(c)).length;
    return weight + overlap + (sameLength ? 1 : 0);
  };
  return lemmas
    .filter((l) => l.id !== target.id && !l.archived)
    .map((l) => ({ l, s: score(l) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.l.simplified.localeCompare(b.l.simplified))
    .slice(0, count)
    .map((x) => x.l);
}
