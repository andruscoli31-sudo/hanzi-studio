// Dal catalogo di partenza all'archivio: scelta delle frasi, dati del lemma nuovo, completamento e testi (funzioni pure).
import { wordKey } from './catalogo';
import type {
  CatalogDialogue,
  CatalogLemma,
  CatalogPhrase,
  CatalogText,
} from './catalogo';
import { cleanHanzi } from './hanzi';
import type { HskEntry } from './hskList';
import type { Lemma, LemmaInput, PartOfSpeech } from './model';
import { pinyinPlain } from './pinyin';
import type { TextInput } from './reader';

/** Fonte scritta sui testi aperti nel lettore. */
export const CATALOG_TEXT_SOURCE = 'Catalogo Hanzi Studio';
/** Frasi d'esempio aggiunte insieme a una parola: poche, le prime del livello più basso. */
export const PHRASES_PER_WORD = 3;

/** Id del testo nel lettore, ricavato da quello del catalogo: non si duplica nemmeno tra dispositivi sincronizzati. */
export const catalogTextId = (itemId: string): string => `catalogo-${itemId}`;

/**
 * true se la frase è un esempio della parola: la elenca, la contiene e la legge allo stesso modo. Il confronto è
 * senza toni (la frase può scrivere i cambi di tono), quindi distingue 还 hái da 还 huán, non 好 hǎo da 好 hào.
 */
export function isPhraseOf(
  phrase: Pick<CatalogPhrase, 'zh' | 'pinyin' | 'words'>,
  word: { simplified: string; pinyin: string },
): boolean {
  return (
    phrase.words.includes(word.simplified) &&
    phrase.zh.includes(word.simplified) &&
    pinyinPlain(phrase.pinyin).includes(pinyinPlain(word.pinyin))
  );
}

/** Le frasi per caratteri della parola, nell'ordine in cui arrivano. */
export function indexPhrases(
  phrases: readonly CatalogPhrase[],
): Map<string, CatalogPhrase[]> {
  const out = new Map<string, CatalogPhrase[]>();
  for (const p of phrases)
    for (const w of new Set(p.words)) {
      const list = out.get(w);
      if (list) list.push(p);
      else out.set(w, [p]);
    }
  return out;
}

/** Lemma nuovo da una voce del catalogo. Il livello lo assegna la lista HSK al salvataggio; fuori lista resta vuoto. */
export function catalogLemmaInput(
  item: CatalogLemma,
  entry: HskEntry | undefined,
): LemmaInput {
  const listed =
    entry && wordKey(entry.zh, entry.py) === wordKey(item.simplified, item.pinyin);
  return {
    simplified: item.simplified,
    pinyin: item.pinyin,
    meaningsIt: item.meaningsIt,
    meaningsEn: item.meaningsEn?.length
      ? item.meaningsEn
      : listed && entry.en
        ? [entry.en]
        : [],
    partOfSpeech: item.partOfSpeech,
    hskLevel: null,
    notes: '',
    categoryId: null,
    tags: [],
  };
}

/** Parole già in archivio (anche archiviate), per caratteri e pinyin numerico. */
export class ArchiveWords {
  private readonly byKey = new Map<string, Lemma>();

  constructor(lemmas: readonly Lemma[]) {
    // Tra due lemmi uguali vince quello non archiviato.
    for (const l of lemmas) {
      const key = wordKey(l.simplified, l.pinyin);
      if (!this.byKey.has(key) || !l.archived) this.byKey.set(key, l);
    }
  }

  /** Il lemma con gli stessi caratteri e lo stesso pinyin, o la bozza degli stessi caratteri ancora senza pinyin. */
  find(word: { simplified: string; pinyin: string }): Lemma | undefined {
    return (
      this.byKey.get(wordKey(word.simplified, word.pinyin)) ??
      this.byKey.get(wordKey(word.simplified, ''))
    );
  }
}

/** Campi vuoti di un lemma che il catalogo può riempire. */
export interface CatalogCompletion {
  lemmaId: string;
  zh: string;
  /** Pinyin finale, da mostrare nell'anteprima. */
  pinyin: string;
  patch: {
    pinyin?: string;
    meaningsIt: string[];
    meaningsEn?: string[];
    partOfSpeech?: PartOfSpeech;
  };
  item: CatalogLemma;
}

/**
 * Lemmi attivi senza significato italiano che il catalogo conosce. Solo campi vuoti: ciò che c'è non si tocca.
 * Senza pinyin il lemma vale solo se il catalogo ha una sola lettura di quei caratteri.
 */
export function planCompletion(
  lemmas: readonly Lemma[],
  catalog: readonly CatalogLemma[],
): CatalogCompletion[] {
  const byKey = new Map(catalog.map((c) => [wordKey(c.simplified, c.pinyin), c]));
  const byZh = new Map<string, CatalogLemma[]>();
  for (const c of catalog) {
    const zh = cleanHanzi(c.simplified);
    byZh.set(zh, [...(byZh.get(zh) ?? []), c]);
  }
  const out: CatalogCompletion[] = [];
  for (const l of lemmas) {
    if (l.archived || l.meaningsIt.some((m) => m.trim())) continue;
    const readings = byZh.get(cleanHanzi(l.simplified)) ?? [];
    const item = l.pinyin.trim()
      ? byKey.get(wordKey(l.simplified, l.pinyin))
      : readings.length === 1
        ? readings[0]
        : undefined;
    if (!item) continue;
    out.push({
      lemmaId: l.id,
      zh: l.simplified,
      pinyin: l.pinyin.trim() || item.pinyin,
      patch: {
        meaningsIt: item.meaningsIt,
        ...(l.pinyin.trim() ? {} : { pinyin: item.pinyin }),
        ...(!l.meaningsEn.length && item.meaningsEn?.length
          ? { meaningsEn: item.meaningsEn }
          : {}),
        ...(!l.partOfSpeech && item.partOfSpeech
          ? { partOfSpeech: item.partOfSpeech }
          : {}),
      },
      item,
    });
  }
  return out;
}

/** Il testo del lettore: solo cinese, una battuta o un capoverso per riga. */
export function catalogTextInput(item: CatalogDialogue | CatalogText): TextInput {
  const lines =
    'turns' in item
      ? item.turns.map((t) => `${t.speaker}：${t.zh}`)
      : item.paragraphs.map((p) => p.zh);
  return {
    title: `${item.title.zh} · ${item.title.it}`,
    body: lines.join('\n'),
    source: CATALOG_TEXT_SOURCE,
  };
}
