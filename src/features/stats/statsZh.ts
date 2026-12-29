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
  skipped: '暂跳过',
};

/** Una parola per ogni titolo di sezione (chiave i18n del titolo). */
export const TITLE_ZH: Record<string, string> = {
  'stats.hero.summary': '概览',
  'stats.charts.daily.title': '每日复习',
  'stats.charts.retention.title': '各项记忆',
  'confusion.title': '易混词',
  'stats.charts.infinite.title': '无尽复习',
  'stats.charts.hskProgress.title': '汉语水平',
  'stats.charts.byState.title': '词汇状态',
  'stats.charts.consolidated.title': '巩固进程',
  'stats.summary.title': '总览',
  'stats.review.title': '复习',
  'stats.extra.title': '额外复习',
  'stats.production.title': '书写',
  'stats.consistency.title': '恒心',
  'stats.time.title': '时间',
  'stats.hsk.title': '水平',
  'stats.boxes.title': '词汇',
};

/** Tutti i caratteri usati: lo script dei font ne fa il sottoinsieme (scripts/font-editoriali.py). */
export const BRUSH_CHARS = [
  ...new Set(Object.values({ ...TILE_ZH, ...TITLE_ZH }).join('')),
]
  .sort()
  .join('');
