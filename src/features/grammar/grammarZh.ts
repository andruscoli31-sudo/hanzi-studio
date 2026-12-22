// Parole cinesi decorative della grammatica: sezioni della scheda e sigle delle categorie d'errore.
import type { MistakeCategory } from '../../core/catalogo';

/** Numeri delle sezioni della scheda (一…八), solo decorativi. */
export const SECTION_NUMBERS = ['一', '二', '三', '四', '五', '六', '七', '八'];

/** Parola cinese accanto al titolo di ogni sezione della scheda. */
export const SECTION_ZH = {
  explanation: '说明',
  conditions: '用法',
  register: '语体',
  examples: '例句',
  contrastive: '对比',
  interference: '误区',
  lemmas: '词语',
  history: '记录',
} as const;

/** Sigla cinese di ogni categoria d'errore (ordine, particelle, relazione logica, classificatori). */
export const ERROR_ZH: Record<MistakeCategory, string> = {
  order: '语序',
  particle: '虚词',
  logic: '逻辑',
  classifier: '量词',
  vocabulary: '词语',
  other: '别类',
};

/** Livelli HSK in cinese (一级…六级), decorativi. */
export const LEVEL_ZH = ['一级', '二级', '三级', '四级', '五级', '六级'];
