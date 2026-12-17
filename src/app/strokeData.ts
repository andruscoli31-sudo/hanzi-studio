// Dati dei tratti dei caratteri (hanzi-writer-data, Arphic PL), letti dallo stesso sito dell'app e tenuti in memoria.
import type { CharStrokes } from '../core/handwriting';

/** Dati di un carattere nel formato di hanzi-writer: contorni dei tratti e linee mediane. */
export interface CharacterData {
  strokes: string[];
  medians: number[][][];
  radStrokes?: number[];
}

export type StrokeLoader = (char: string) => Promise<CharacterData | null>;

const cache = new Map<string, Promise<CharacterData | null>>();

/**
 * Caricatore predefinito: `strokes/<carattere>.json` sotto la base dell'app (copiati da
 * `npm run strokes`). Nessuna richiesta a server esterni; il service worker li tiene per l'uso offline.
 */
export const loadStrokes: StrokeLoader = (char) => {
  let hit = cache.get(char);
  if (!hit) {
    const url = `${import.meta.env.BASE_URL}strokes/${encodeURIComponent(char)}.json`;
    hit = fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<CharacterData>) : null))
      .catch(() => null);
    // Un errore (per esempio offline e mai scaricato) non resta in memoria: si riprova la volta dopo.
    void hit.then((d) => {
      if (!d) cache.delete(char);
    });
    cache.set(char, hit);
  }
  return hit;
};

export function toCharStrokes(char: string, data: CharacterData): CharStrokes {
  return { char, medians: data.medians.map((m) => m.map(([x, y]) => ({ x, y }))) };
}

/** Carica i dati di più caratteri, al massimo `concurrency` alla volta; quelli mancanti si saltano. */
export async function loadPool(
  chars: readonly string[],
  loader: StrokeLoader,
  concurrency = 8,
): Promise<CharStrokes[]> {
  const out: (CharStrokes | null)[] = new Array(chars.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < chars.length) {
      const i = next++;
      const data = await loader(chars[i]);
      if (data) out[i] = toCharStrokes(chars[i], data);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, chars.length) }, worker));
  return out.filter((c): c is CharStrokes => c !== null);
}
