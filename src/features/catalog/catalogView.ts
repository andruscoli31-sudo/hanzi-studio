// Catalogo, solo presentazione: indirizzi, filtri, ricerca e parole cinesi decorative (solo caratteri dei font editoriali).
import {
  CATALOG_LEVELS,
  CATALOG_TYPES,
  type CatalogItems,
  type CatalogLevel,
  type CatalogType,
} from '../../core/catalogo';
import { pinyinPlain } from '../../core/pinyin';

export const TYPE_ZH: Record<CatalogType, string> = {
  lemmi: '词',
  frasi: '句',
  grammatica: '法',
  errori: '误',
  dialoghi: '对',
  testi: '文',
};

export const LEVEL_NUMBER_ZH = ['一', '二', '三', '四', '五', '六', '七'];

export function readLevel(value: string | null): CatalogLevel {
  return CATALOG_LEVELS.find((l) => String(l) === value) ?? 1;
}

export function readType(value: string | null): CatalogType {
  return CATALOG_TYPES.find((t) => t === value) ?? 'lemmi';
}

export const catalogUrl = (level: CatalogLevel, type: CatalogType = 'lemmi') =>
  `/archivio/catalogo?livello=${level}&tipo=${type}`;

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** I testi in cui cercare una voce: cinese, significati e pinyin senza toni né spazi. */
function searchable(item: CatalogItems[CatalogType]): { text: string; pinyin: string } {
  if ('simplified' in item)
    return {
      text: [item.simplified, ...item.meaningsIt, ...(item.meaningsEn ?? [])].join('\n'),
      pinyin: item.pinyin,
    };
  if ('wrong' in item)
    return { text: [item.right, item.wrong, item.why.it].join('\n'), pinyin: '' };
  if ('pattern' in item)
    return {
      text: [item.title.it, item.title.en ?? '', item.pattern].join('\n'),
      pinyin: item.patternPinyin,
    };
  const line = 'zh' in item ? item : item.title;
  return { text: [line.zh, line.it, line.en ?? ''].join('\n'), pinyin: line.pinyin };
}

/** Funzione di ricerca: prepara i testi una volta, poi filtra a ogni lettera (anche migliaia di voci). */
export function catalogSearch<T extends CatalogItems[CatalogType]>(
  items: readonly T[],
): (query: string) => T[] {
  let ready: { item: T; text: string; pinyin: string }[] | null = null;
  return (query) => {
    const q = fold(query.trim());
    if (!q) return [...items];
    ready ??= items.map((item) => {
      const s = searchable(item);
      return { item, text: fold(s.text), pinyin: pinyinPlain(s.pinyin) };
    });
    const plain = /^[a-züÀ-ÿ1-5' ]+$/i.test(query.trim()) ? pinyinPlain(query) : '';
    return ready
      .filter((r) => r.text.includes(q) || (plain && r.pinyin.includes(plain)))
      .map((r) => r.item);
  };
}
