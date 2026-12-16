// Validazione dei dati di un lemma prima del salvataggio (campi obbligatori e formati).
import { cleanHanzi, isValidHanzi } from './hanzi';
import { HSK_LEVELS, normalizeTagName } from './model';
import type { LemmaInput } from './model';
import { parsePinyin } from './pinyin';

export type LemmaField = 'simplified' | 'pinyin' | 'meaningsIt' | 'hskLevel';

/** Chiavi di traduzione degli errori, campo per campo (vuoto se tutto è valido). */
export type LemmaErrors = Partial<Record<LemmaField, string>>;

export function validateLemmaInput(input: LemmaInput): LemmaErrors {
  const errors: LemmaErrors = {};
  if (!cleanHanzi(input.simplified)) errors.simplified = 'errors.simplifiedRequired';
  else if (!isValidHanzi(input.simplified))
    errors.simplified = 'errors.simplifiedInvalid';

  if (!input.pinyin.trim()) errors.pinyin = 'errors.pinyinRequired';
  else if (!parsePinyin(input.pinyin).valid) errors.pinyin = 'errors.pinyinInvalid';

  if (!input.meaningsIt.some((m) => m.trim()))
    errors.meaningsIt = 'errors.meaningItRequired';

  if (
    input.hskLevel !== null &&
    !(HSK_LEVELS as readonly number[]).includes(input.hskLevel)
  ) {
    errors.hskLevel = 'errors.hskInvalid';
  }
  return errors;
}

/** Ripulisce i dati prima del salvataggio (spazi, righe vuote, tag duplicati). */
export function cleanLemmaInput(input: LemmaInput): LemmaInput {
  const list = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean);
  return {
    ...input,
    simplified: cleanHanzi(input.simplified),
    pinyin: input.pinyin.trim(),
    meaningsIt: list(input.meaningsIt),
    meaningsEn: list(input.meaningsEn),
    notes: input.notes.trim(),
    tags: [...new Set(input.tags.map(normalizeTagName).filter(Boolean))],
  };
}
