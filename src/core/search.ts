// Ricerca, filtri e ordinamento dei lemmi in memoria (funzioni pure, veloci su migliaia di voci).
import type { HskLevel, HskState, Lemma } from './model';
import { pinyinMatcher } from './pinyin';
import { foldText } from './text';

export type SortKey = 'createdAt' | 'updatedAt' | 'pinyin' | 'simplified';
export type SortDir = 'asc' | 'desc';

export interface SearchParams {
  query: string;
  categoryId: string | null;
  tagId: string | null;
  hskLevel: HskLevel | 'none' | null;
  /** Presenza nella lista HSK 3.0: solo «in lista», solo «fuori lista», o tutti (null). */
  hskState?: HskState | null;
  /** Solo i preferiti. */
  favoriteOnly?: boolean;
  /** 'active' = solo non archiviati, 'archived' = solo archiviati, 'all' = tutti. */
  archived: 'active' | 'archived' | 'all';
  sort: SortKey;
  dir: SortDir;
}

export const DEFAULT_SEARCH: SearchParams = {
  query: '',
  categoryId: null,
  tagId: null,
  hskLevel: null,
  archived: 'active',
  sort: 'createdAt',
  dir: 'desc',
};

/** Lemma con il testo già preparato per la ricerca (calcolato una volta sola). */
export interface IndexedLemma {
  lemma: Lemma;
  tagIds: string[];
  text: string;
}

export function indexLemma(lemma: Lemma, tagIds: string[]): IndexedLemma {
  const text = foldText(
    [lemma.simplified, ...lemma.meaningsIt, ...lemma.meaningsEn, lemma.notes].join('\n'),
  );
  return { lemma, tagIds, text };
}

const collatorIt = new Intl.Collator('it');
const collatorZh = new Intl.Collator('zh-Hans-CN');

function compare(a: Lemma, b: Lemma, key: SortKey): number {
  switch (key) {
    case 'createdAt':
      return a.createdAt.localeCompare(b.createdAt);
    case 'updatedAt':
      return a.updatedAt.localeCompare(b.updatedAt);
    case 'pinyin':
      return (
        collatorIt.compare(a.pinyinPlain, b.pinyinPlain) ||
        a.pinyinNumeric.localeCompare(b.pinyinNumeric)
      );
    case 'simplified':
      return collatorZh.compare(a.simplified, b.simplified);
  }
}

export function searchLemmas(
  items: readonly IndexedLemma[],
  params: SearchParams,
): Lemma[] {
  const q = foldText(params.query);
  const pinyin = q ? pinyinMatcher(params.query) : null;
  const result: Lemma[] = [];
  for (const it of items) {
    const l = it.lemma;
    if (params.archived === 'active' && l.archived) continue;
    if (params.archived === 'archived' && !l.archived) continue;
    if (params.categoryId && l.categoryId !== params.categoryId) continue;
    if (params.tagId && !it.tagIds.includes(params.tagId)) continue;
    if (params.hskLevel === 'none' && l.hskLevel !== null) continue;
    if (typeof params.hskLevel === 'number' && l.hskLevel !== params.hskLevel) continue;
    if (params.hskState && l.hskState !== params.hskState) continue;
    if (params.favoriteOnly && !l.favorite) continue;
    if (q && !it.text.includes(q) && !(pinyin && pinyin(l.pinyinNumeric, l.pinyinPlain)))
      continue;
    result.push(l);
  }
  const sign = params.dir === 'asc' ? 1 : -1;
  return result.sort(
    (a, b) => sign * compare(a, b, params.sort) || a.id.localeCompare(b.id),
  );
}
