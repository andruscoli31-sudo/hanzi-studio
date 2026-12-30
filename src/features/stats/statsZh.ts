// Parole cinesi decorative delle Statistiche (corsivo Zhi Mang Xing): nascoste agli screen reader, solo semplificati.

/** Una parola per ogni riquadro del riepilogo (chiavi di `summaryTiles`). */
export const TILE_ZH: Record<string, string> = {
  total: '总数',
  new: '新词',
  learning: '学习中',
  known: '已巩固',
  overdue: '待复习',
  toRecover: '待补习',
  srsCorrect: '记得准',
  exerciseCorrect: '练习对',
  forgotten: '遗忘',
  learned7: '周内学成',
  learned30: '月内学成',
  streak: '连日',
};

/** Una parola per ogni titolo di sezione (chiave i18n del gruppo). */
export const TITLE_ZH: Record<string, string> = {
  'stats.folds.words.title': '词汇',
  'stats.folds.hsk.title': '水平',
  'stats.folds.skills.title': '各项记忆',
  'stats.folds.habit.title': '恒心',
  'stats.folds.points.title': '积分',
  'stats.folds.numbers.title': '总览',
};

/** Tutti i caratteri usati: lo script dei font ne fa il sottoinsieme (scripts/font-editoriali.py). */
export const BRUSH_CHARS = [
  ...new Set(Object.values({ ...TILE_ZH, ...TITLE_ZH }).join('')),
]
  .sort()
  .join('');
