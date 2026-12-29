// Dinastie: scala del giorno proporzionata all'obiettivo di punti. Funzioni pure, nessun dato salvato qui.

export const DYNASTY_IDS = [
  'shang',
  'zhou',
  'qin',
  'han',
  'sui',
  'tang',
  'song',
  'yuan',
  'ming',
  'qing',
] as const;
export type DynastyId = (typeof DYNASTY_IDS)[number];

export interface Dynasty {
  id: DynastyId;
  char: string;
  pinyin: string;
  /** Quota dell'obiettivo giornaliero a cui si arriva: 1 = obiettivo raggiunto (i Tang). */
  share: number;
}

/** Dal basso verso l'alto. I Tang coincidono con l'obiettivo; i Qing sono una giornata eccezionale. */
export const DYNASTIES: readonly Dynasty[] = [
  { id: 'shang', char: '商', pinyin: 'Shāng', share: 0 },
  { id: 'zhou', char: '周', pinyin: 'Zhōu', share: 0.12 },
  { id: 'qin', char: '秦', pinyin: 'Qín', share: 0.28 },
  { id: 'han', char: '汉', pinyin: 'Hàn', share: 0.48 },
  { id: 'sui', char: '隋', pinyin: 'Suí', share: 0.74 },
  { id: 'tang', char: '唐', pinyin: 'Táng', share: 1 },
  { id: 'song', char: '宋', pinyin: 'Sòng', share: 1.3 },
  { id: 'yuan', char: '元', pinyin: 'Yuán', share: 1.65 },
  { id: 'ming', char: '明', pinyin: 'Míng', share: 2.05 },
  { id: 'qing', char: '清', pinyin: 'Qīng', share: 2.5 },
];

/** Punti da cui comincia una dinastia, per un obiettivo dato. */
export function dynastyThreshold(dynasty: Dynasty, goal: number): number {
  return Math.ceil(dynasty.share * Math.max(1, goal) - 1e-9);
}

export interface Climb {
  current: Dynasty;
  index: number;
  next: Dynasty | null;
  /** Punti che mancano alla prossima (0 in cima). */
  missing: number;
  /** Avanzamento tra la dinastia di adesso e la prossima, da 0 a 1. */
  fraction: number;
}

/** A che punto della salita si è con questi punti. */
export function climb(points: number, goal: number): Climb {
  let index = 0;
  DYNASTIES.forEach((d, i) => {
    if (points >= dynastyThreshold(d, goal)) index = i;
  });
  const current = DYNASTIES[index];
  const next = DYNASTIES[index + 1] ?? null;
  if (!next) return { current, index, next, missing: 0, fraction: 1 };
  const from = dynastyThreshold(current, goal);
  const to = dynastyThreshold(next, goal);
  return {
    current,
    index,
    next,
    missing: to - points,
    fraction: Math.min(1, Math.max(0, (points - from) / Math.max(1, to - from))),
  };
}

/** Quante volte si è arrivati a ogni dinastia: un giorno conta per tutte quelle attraversate. */
export function dynastyCollection(
  days: readonly { points: number; goal: number }[],
): Record<DynastyId, number> {
  const out = Object.fromEntries(DYNASTY_IDS.map((id) => [id, 0])) as Record<
    DynastyId,
    number
  >;
  for (const day of days) {
    if (day.points <= 0) continue;
    const top = climb(day.points, day.goal).index;
    for (let i = 0; i <= top; i++) out[DYNASTIES[i].id] += 1;
  }
  return out;
}
