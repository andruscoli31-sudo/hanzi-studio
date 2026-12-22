// Letture del catalogo che servono alle scritture dell'archivio: voci delle parole e frasi collegate, solo i livelli necessari.
import { CATALOG_LEVELS, wordKey } from '../core/catalogo';
import type { CatalogLemma, CatalogLevel, CatalogPhrase } from '../core/catalogo';
import { indexPhrases, isPhraseOf, PHRASES_PER_WORD } from '../core/catalogoArchivio';
import type { HskEntry } from '../core/hskList';
import type { CatalogSource } from './catalogo';

/** Attesa massima quando il catalogo è solo un aiuto: con una rete lenta la parola si aggiunge lo stesso. */
const PATIENCE_MS = 4000;

export interface CatalogWord {
  item: CatalogLemma;
  phrases: CatalogPhrase[];
}

/** Il lavoro sul catalogo, o `fallback` se il catalogo non risponde. */
export async function orElse<T>(work: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), PATIENCE_MS);
  });
  return Promise.race([work.catch(() => fallback), late]).finally(() =>
    clearTimeout(timer),
  );
}

/**
 * Le frasi di ogni parola (chiave: id della voce): dal livello della parola e, solo per chi non ne ha trovate, dai
 * livelli successivi.
 */
export async function phrasesOf(
  catalog: CatalogSource,
  items: readonly CatalogLemma[],
): Promise<Map<string, CatalogPhrase[]>> {
  const out = new Map<string, CatalogPhrase[]>();
  let missing: CatalogLemma[] = [];
  for (const level of CATALOG_LEVELS) {
    missing = [...missing, ...items.filter((i) => i.level === level)];
    if (!missing.length) continue;
    const index = indexPhrases(await catalog.load('frasi', level));
    missing = missing.filter((item) => {
      const found = (index.get(item.simplified) ?? [])
        .filter((p) => isPhraseOf(p, item))
        .slice(0, PHRASES_PER_WORD);
      if (found.length) out.set(item.id, found);
      return !found.length;
    });
  }
  return out;
}

/** Le voci del catalogo per alcune parole della lista HSK (chiave: caratteri), con le frasi collegate. */
export async function wordsForEntries(
  catalog: CatalogSource,
  entries: readonly HskEntry[],
): Promise<Map<string, CatalogWord>> {
  const wanted = new Map(entries.map((e) => [wordKey(e.zh, e.py), e.zh]));
  const levels = [...new Set(entries.map((e) => e.level as CatalogLevel))];
  const lemmas = (await Promise.all(levels.map((l) => catalog.load('lemmi', l)))).flat();
  const items = lemmas.filter((l) => wanted.has(wordKey(l.simplified, l.pinyin)));
  const phrases = await phrasesOf(catalog, items).catch(
    () => new Map<string, CatalogPhrase[]>(),
  );
  return new Map(
    items.map((item) => [
      wanted.get(wordKey(item.simplified, item.pinyin))!,
      { item, phrases: phrases.get(item.id) ?? [] },
    ]),
  );
}

/** Tutti i lemmi del catalogo, di ogni livello. */
export async function allCatalogLemmas(catalog: CatalogSource): Promise<CatalogLemma[]> {
  return (await Promise.all(CATALOG_LEVELS.map((l) => catalog.load('lemmi', l)))).flat();
}
