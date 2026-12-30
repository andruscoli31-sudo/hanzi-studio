// La carpa: forme, traguardo, avanzamento e stirpe. Funzioni pure: leggono la padronanza, non la scrivono mai.
import type { HskIndex } from '../hskList';
import type { HskLevel } from '../model';

/** Forme nell'ordine in cui si raggiungono; `gold` è il drago d'oro. */
export const FORMS = ['fry', 'carp', 'whiskered', 'dragon', 'gold'] as const;
export type MascotForm = (typeof FORMS)[number];

export const FORM_INFO: Record<
  MascotForm,
  { zh: string; pinyin: string; share: number }
> = {
  fry: { zh: '鱼苗', pinyin: 'yúmiáo', share: 0 },
  carp: { zh: '鲤鱼', pinyin: 'lǐyú', share: 0.25 },
  whiskered: { zh: '长须鲤', pinyin: 'chángxū lǐ', share: 0.6 },
  dragon: { zh: '龙', pinyin: 'lóng', share: 0.9 },
  gold: { zh: '金龙', pinyin: 'jīnlóng', share: 0.9 },
};

/** Traguardi possibili: 7 vale per la fascia 7–9, che la lista non distingue. */
export const TARGET_LEVELS = [1, 2, 3, 4, 5, 6, 7] as const satisfies readonly HskLevel[];
export type TargetLevel = (typeof TARGET_LEVELS)[number];

export const MASCOT_NAME = { min: 1, max: 12, zh: '小鲤', default: 'Xiǎolǐ' } as const;
/** Parole ancora da consolidare perché un livello si possa scegliere. */
export const MIN_TARGET_WORDS = 50;
/** Quota di tutte le parole HSK per il drago d'oro. */
export const GOLD_SHARE = 0.9;
/** Una perla ogni 5%. */
export const PEARLS = 20;
/** Quanto cresce al massimo dentro una forma. */
export const GROWTH = 0.12;

/** Come si è arrivati a una forma: `test` è riservato al futuro test di livello. */
export interface FormReached {
  at: string;
  source: 'study' | 'test';
}

/** Una generazione: una riga nella tabella `mascots`, con id uguale al suo numero. */
export interface MascotGeneration {
  id: string;
  generation: number;
  name: string;
  nameAt: string;
  level: TargetLevel;
  levelAt: string;
  activatedAt: string;
  /** Parole (caratteri) già consolidate alla nascita: non contano per questa carpa. */
  baseline: string[];
  /** Massimo di parole del traguardo consolidate dalla nascita: non scende mai. */
  best: number;
  /** Massimo di parole consolidate dalla nascita, anche fuori dal traguardo: serve alle monete. */
  words: number;
  reached: Partial<Record<MascotForm, FormReached>>;
  /** Forme già festeggiate a schermo intero. */
  celebrated: MascotForm[];
}

const rank = (f: MascotForm) => FORMS.indexOf(f);

export function currentForm(g: Pick<MascotGeneration, 'reached'>): MascotForm {
  return [...FORMS].reverse().find((f) => g.reached[f]) ?? 'fry';
}

export function cleanName(value: string): string | null {
  const name = value.trim().replace(/\s+/g, ' ');
  const length = [...name].length;
  return length >= MASCOT_NAME.min && length <= MASCOT_NAME.max ? name : null;
}

/** Parole HSK fino a un livello. */
function wordsUpTo(index: HskIndex, level: TargetLevel): string[] {
  return [...index.byZh.values()].filter((e) => e.level <= level).map((e) => e.zh);
}

export interface LevelOption {
  level: TargetLevel;
  /** Parole del traguardo: quelle non ancora consolidate. */
  words: number;
  allowed: boolean;
}

/** I livelli con le parole che mancano. Chi le sa quasi tutte può scegliere almeno l'ultimo. */
export function levelOptions(
  index: HskIndex,
  consolidated: ReadonlySet<string>,
): LevelOption[] {
  const out = TARGET_LEVELS.map((level) => {
    const words = wordsUpTo(index, level).filter((zh) => !consolidated.has(zh)).length;
    return { level, words, allowed: words >= MIN_TARGET_WORDS };
  });
  if (!out.some((o) => o.allowed)) out[out.length - 1].allowed = true;
  return out;
}

export function defaultLevel(options: readonly LevelOption[]): TargetLevel {
  return (options.find((o) => o.allowed) ?? options[options.length - 1]).level;
}

/** Si alza sempre; si abbassa solo finché è un avannotto. */
export function canRetarget(g: MascotGeneration, level: TargetLevel): boolean {
  return level > g.level || (level < g.level && currentForm(g) === 'fry');
}

/** Un avannotto nuovo può nascere solo da un drago, verso una porta più alta. */
export function canHatch(g: MascotGeneration, level: TargetLevel): boolean {
  return rank(currentForm(g)) >= rank('dragon') && level > g.level;
}

export function newGeneration(input: {
  generation: number;
  name: string;
  level: TargetLevel;
  consolidated: ReadonlySet<string>;
  at: string;
}): MascotGeneration {
  const { generation, name, level, consolidated, at } = input;
  return {
    id: String(generation),
    generation,
    name,
    nameAt: at,
    level,
    levelAt: at,
    activatedAt: at,
    baseline: [...consolidated].sort(),
    best: 0,
    words: 0,
    reached: { fry: { at, source: 'study' } },
    celebrated: ['fry'],
  };
}

/** Quante parole ha il traguardo. */
export function targetSize(
  g: Pick<MascotGeneration, 'level' | 'baseline'>,
  index: HskIndex,
): number {
  const before = new Set(g.baseline);
  return wordsUpTo(index, g.level).filter((zh) => !before.has(zh)).length;
}

/** Parole che bastano per una forma (almeno una: con un traguardo vuoto non si diventa drago per niente). */
export const wordsForForm = (form: MascotForm, size: number): number =>
  form === 'fry' ? 0 : Math.max(1, Math.ceil(FORM_INFO[form].share * size - 1e-9));

/**
 * Aggiorna una generazione con le parole consolidate adesso. Il massimo non scende mai, le forme raggiunte
 * non si perdono. Restituisce la stessa riga se non è cambiato niente.
 */
export function advance(
  g: MascotGeneration,
  index: HskIndex,
  consolidated: ReadonlySet<string>,
  at: string,
): MascotGeneration {
  const before = new Set(g.baseline);
  const target = wordsUpTo(index, g.level);
  const size = target.filter((zh) => !before.has(zh)).length;
  const now = target.filter((zh) => !before.has(zh) && consolidated.has(zh)).length;
  const best = Math.max(g.best, now);
  let all = 0;
  for (const zh of consolidated) if (!before.has(zh)) all++;
  const words = Math.max(g.words, all, best);
  const reached = { ...g.reached };
  for (const form of ['carp', 'whiskered', 'dragon'] as const)
    if (!reached[form] && best >= wordsForForm(form, size))
      reached[form] = { at, source: 'study' };
  if (!reached.gold && reached.dragon && g.level === 7) {
    let known = 0;
    for (const zh of index.byZh.keys()) if (consolidated.has(zh)) known++;
    if (known >= GOLD_SHARE * index.byZh.size) reached.gold = { at, source: 'study' };
  }
  const same =
    best === g.best &&
    words === g.words &&
    Object.keys(reached).length === Object.keys(g.reached).length;
  return same ? g : { ...g, best, words, reached };
}

/** Cambia traguardo: il massimo riparte dalle parole che contano per il livello nuovo. */
export function retarget(
  g: MascotGeneration,
  level: TargetLevel,
  index: HskIndex,
  consolidated: ReadonlySet<string>,
  at: string,
): MascotGeneration {
  if (!canRetarget(g, level)) throw new Error('Traguardo non ammesso');
  // Alzandolo, le parole già contate restano contate; abbassandolo, si ricontano.
  const next = { ...g, level, levelAt: at, best: level > g.level ? g.best : 0 };
  return advance(next, index, consolidated, at);
}

export interface MascotProgress {
  form: MascotForm;
  next: MascotForm | null;
  /** Parole che mancano alla forma successiva. */
  missing: number;
  best: number;
  size: number;
  /** Quota del traguardo, da 0 a 1. */
  share: number;
  /** Perle accese, da 0 a 20. */
  pearls: number;
  /** Ingrandimento dentro la forma, da 1 a 1,12. */
  scale: number;
}

export function progressOf(g: MascotGeneration, index: HskIndex): MascotProgress {
  const size = targetSize(g, index);
  const form = currentForm(g);
  const share = size > 0 ? Math.min(1, g.best / size) : 1;
  const next =
    form === 'gold' || (form === 'dragon' && g.level !== 7)
      ? null
      : FORMS[rank(form) + 1];
  const pearls = Math.floor(share * PEARLS + 1e-9);
  const from = Math.round(FORM_INFO[form].share * PEARLS);
  const to =
    next && next !== 'gold' ? Math.round(FORM_INFO[next].share * PEARLS) : PEARLS;
  const inside = Math.min(1, Math.max(0, (pearls - from) / Math.max(1, to - from)));
  return {
    form,
    next,
    missing: next ? Math.max(0, wordsForForm(next, size) - g.best) : 0,
    best: g.best,
    size,
    share,
    pearls,
    scale: 1 + GROWTH * inside,
  };
}

/** Il drago è cresciuto: si può scegliere una porta più alta. */
export function hatchOptions(
  g: MascotGeneration,
  options: readonly LevelOption[],
): LevelOption[] {
  return options.filter((o) => o.allowed && canHatch(g, o.level));
}

/**
 * La stessa generazione nata o cresciuta su due dispositivi: vince la nascita più vecchia, con il suo elenco
 * di partenza; nome e traguardo sono quelli scelti per ultimi; forme e massimi si sommano. L'ordine non conta.
 */
export function mergeGenerations(
  a: MascotGeneration,
  b: MascotGeneration,
): MascotGeneration {
  const key = (g: MascotGeneration) => `${g.activatedAt}|${JSON.stringify(g.baseline)}`;
  const [first, second] = key(a) <= key(b) ? [a, b] : [b, a];
  // Le scelte fatte alla nascita della più giovane non contano: chi la creava non sapeva della più vecchia.
  const chosen = (at: 'nameAt' | 'levelAt', value: 'name' | 'level') => {
    if (key(a) !== key(b) && second[at] === second.activatedAt) return first;
    const of = (g: MascotGeneration) => `${g[at]}|${String(g[value])}`;
    return of(a) >= of(b) ? a : b;
  };
  const named = chosen('nameAt', 'name');
  const levelled = chosen('levelAt', 'level');
  const reached: MascotGeneration['reached'] = {};
  for (const f of FORMS) {
    const x = a.reached[f];
    const y = b.reached[f];
    const pick =
      x && y ? (`${x.at}|${x.source}` <= `${y.at}|${y.source}` ? x : y) : (x ?? y);
    if (pick) reached[f] = pick;
  }
  // Un massimo contato da un altro elenco di partenza, o per un livello più alto, non vale qui.
  const counts = (g: MascotGeneration) =>
    key(g) === key(first) && g.level <= levelled.level;
  return {
    id: first.id,
    generation: first.generation,
    name: named.name,
    nameAt: named.nameAt,
    level: levelled.level,
    levelAt: levelled.levelAt,
    activatedAt: first.activatedAt,
    baseline: first.baseline,
    best: Math.max(0, ...[a, b].filter(counts).map((g) => g.best)),
    words: Math.max(
      0,
      ...[a, b].filter((g) => key(g) === key(first)).map((g) => g.words),
    ),
    reached,
    celebrated: FORMS.filter((f) => a.celebrated.includes(f) || b.celebrated.includes(f)),
  };
}
