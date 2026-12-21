// Indice dell'etimologia (Make Me a Hanzi) condiviso: si carica una sola volta, quando una schermata lo chiede.

/** [tipo, fonetico, semantico, indizio, decomposizione, pinyin, significato] per carattere. */
export type EtymologyEntry = [
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
];
export type EtymologyIndex = Record<string, EtymologyEntry | string>;

let cache: EtymologyIndex | null = null;
let loading: Promise<EtymologyIndex> | null = null;

/** L'indice (circa 1 MB) si carica una sola volta, quando si apre la sezione. */
export function loadEtymologyIndex(): Promise<EtymologyIndex> {
  if (cache) return Promise.resolve(cache);
  loading ??= import('./etymology.generated.json').then((m) => {
    cache = m.default as unknown as EtymologyIndex;
    return cache;
  });
  return loading;
}

/** L'indice, se è già caricato (altrimenti null, senza avviare il caricamento). */
export function cachedEtymologyIndex(): EtymologyIndex | null {
  return cache;
}

/** Voce di un carattere, se l'indice la contiene. */
export function etymologyEntry(index: EtymologyIndex, ch: string): EtymologyEntry | null {
  const e = index[ch];
  return Array.isArray(e) ? e : null;
}
