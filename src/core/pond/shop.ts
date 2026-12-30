// Catalogo dello stagno: oggetti, posti, prezzi e che cosa si indossa. Solo dati e funzioni pure.
import { FORMS, currentForm } from './mascot';
import type { MascotGeneration } from './mascot';
import type { CoinMove } from './coins';

export const SLOTS = [
  'head',
  'face',
  'neck',
  'ornament',
  'livery',
  'decor',
  'scene',
] as const;
export type Slot = (typeof SLOTS)[number];

export const ITEM_IDS = [
  'cappello_bambu',
  'fiore_pesco',
  'occhiali_oro',
  'sciarpa_giada',
  'moneta_fortuna',
  'ventaglio',
  'fior_loto',
  'lanterne',
  'ponte',
  'padiglione',
  'notte_luna',
  'neve',
  'festa_primavera',
  'cresta_rossa',
  'carpa_inchiostro',
  'cappello_primo',
  'porta_drago',
] as const;
export type ItemId = (typeof ITEM_IDS)[number];

/** Monete, premio del primo drago, oppure un prodotto a pagamento (nessuno, per ora: docs/negozio-futuro.md). */
export type Price =
  | { kind: 'coins'; amount: number }
  | { kind: 'prize'; for: 'dragon' }
  | { kind: 'money'; productId: string };

export interface PondItem {
  id: ItemId;
  slot: Slot;
  zh: string;
  pinyin: string;
  price: Price;
}

const coins = (amount: number): Price => ({ kind: 'coins', amount });
const PRIZE: Price = { kind: 'prize', for: 'dragon' };

export const ITEMS: readonly PondItem[] = [
  { id: 'cappello_bambu', slot: 'head', zh: '斗笠', pinyin: 'dǒulì', price: coins(80) },
  { id: 'fiore_pesco', slot: 'head', zh: '桃花', pinyin: 'táohuā', price: coins(100) },
  { id: 'occhiali_oro', slot: 'face', zh: '眼镜', pinyin: 'yǎnjìng', price: coins(300) },
  { id: 'sciarpa_giada', slot: 'neck', zh: '围巾', pinyin: 'wéijīn', price: coins(120) },
  {
    id: 'moneta_fortuna',
    slot: 'neck',
    zh: '铜钱',
    pinyin: 'tóngqián',
    price: coins(200),
  },
  { id: 'ventaglio', slot: 'ornament', zh: '扇子', pinyin: 'shànzi', price: coins(150) },
  { id: 'fior_loto', slot: 'decor', zh: '荷花', pinyin: 'héhuā', price: coins(60) },
  { id: 'lanterne', slot: 'decor', zh: '灯笼', pinyin: 'dēnglong', price: coins(150) },
  { id: 'ponte', slot: 'decor', zh: '桥', pinyin: 'qiáo', price: coins(350) },
  { id: 'padiglione', slot: 'decor', zh: '亭子', pinyin: 'tíngzi', price: coins(800) },
  { id: 'notte_luna', slot: 'scene', zh: '月夜', pinyin: 'yuèyè', price: coins(500) },
  { id: 'neve', slot: 'scene', zh: '雪', pinyin: 'xuě', price: coins(600) },
  {
    id: 'festa_primavera',
    slot: 'scene',
    zh: '春节',
    pinyin: 'Chūnjié',
    price: coins(600),
  },
  {
    id: 'cresta_rossa',
    slot: 'livery',
    zh: '丹顶',
    pinyin: 'dāndǐng',
    price: coins(400),
  },
  {
    id: 'carpa_inchiostro',
    slot: 'livery',
    zh: '墨鲤',
    pinyin: 'mòlǐ',
    price: coins(700),
  },
  {
    id: 'cappello_primo',
    slot: 'head',
    zh: '状元帽',
    pinyin: 'zhuàngyuán mào',
    price: PRIZE,
  },
  { id: 'porta_drago', slot: 'decor', zh: '龙门', pinyin: 'Lóngmén', price: PRIZE },
];

export const itemById = (id: string): PondItem | undefined =>
  ITEMS.find((i) => i.id === id);

/** Un drago, in qualunque generazione, apre i premi. */
export const hasDragon = (generations: readonly MascotGeneration[]): boolean =>
  generations.some((g) => FORMS.indexOf(currentForm(g)) >= FORMS.indexOf('dragon'));

export function ownedItems(
  moves: readonly CoinMove[],
  generations: readonly MascotGeneration[],
): Set<ItemId> {
  const bought = new Set(moves.filter((m) => m.kind === 'purchase').map((m) => m.ref));
  const dragon = hasDragon(generations);
  return new Set(
    ITEMS.filter((i) => (i.price.kind === 'prize' ? dragon : bought.has(i.id))).map(
      (i) => i.id,
    ),
  );
}

export type PurchaseProblem = 'owned' | 'coins' | 'notForSale';

/** Perché non si può comprare, oppure null. */
export function purchaseProblem(
  item: PondItem,
  owned: ReadonlySet<ItemId>,
  balance: number,
): PurchaseProblem | null {
  if (owned.has(item.id)) return 'owned';
  if (item.price.kind !== 'coins') return 'notForSale';
  return balance < item.price.amount ? 'coins' : null;
}

/** Che cosa si vede addosso alla carpa e nello stagno. */
export interface Look {
  head: ItemId | null;
  face: ItemId | null;
  neck: ItemId | null;
  ornament: ItemId | null;
  livery: ItemId | null;
  scene: ItemId | null;
  /** Le decorazioni hanno posti fissi: possono stare tutte insieme. */
  decor: ItemId[];
}
export const SETTING_LOOK = 'ui.settings.mascot.look';
export const EMPTY_LOOK: Look = {
  head: null,
  face: null,
  neck: null,
  ornament: null,
  livery: null,
  scene: null,
  decor: [],
};

/** Legge ciò che è salvato e tiene solo gli oggetti che si possiedono, al loro posto. */
export function readLook(value: unknown, owned: ReadonlySet<ItemId>): Look {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const look: Look = { ...EMPTY_LOOK, decor: [] };
  for (const item of ITEMS) {
    if (!owned.has(item.id)) continue;
    if (item.slot === 'decor') {
      if (Array.isArray(v.decor) && v.decor.includes(item.id)) look.decor.push(item.id);
    } else if (v[item.slot] === item.id) look[item.slot] = item.id;
  }
  return look;
}

export const isWorn = (look: Look, item: PondItem): boolean =>
  item.slot === 'decor' ? look.decor.includes(item.id) : look[item.slot] === item.id;

/** Indossa o toglie: nello stesso posto ne resta uno solo, tranne le decorazioni. */
export function toggleItem(look: Look, item: PondItem, on = !isWorn(look, item)): Look {
  if (item.slot === 'decor') {
    const rest = look.decor.filter((id) => id !== item.id);
    return { ...look, decor: on ? [...rest, item.id] : rest };
  }
  return { ...look, [item.slot]: on ? item.id : null };
}
