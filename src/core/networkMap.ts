// Mappa della rete (vista libera): punteggio di vicinanza semantica, ordine regolabile, disposizione a corone e opacità in base alla distanza dalla vista.
import type { NetworkKind } from './relations';

/** Un nodo della mappa: una parola dell'archivio oppure una parola esterna (non ancora in archivio). */
export interface MapNode {
  id: string;
  simplified: string;
  pinyin: string;
  /** Significato italiano (archivio) o gloss della fonte (esterne). */
  meaning: string;
  inArchive: boolean;
  hskLevel: number | null;
  kinds: NetworkKind[];
}

/** Peso di ogni tipo di collegamento per la vicinanza semantica. Più alto = più vicino. */
export const KIND_WEIGHT: Record<NetworkKind, number> = {
  synonym: 10,
  sameField: 7,
  related: 6,
  hypernym: 8,
  hyponym: 8,
  coordinate: 8,
  antonym: 6,
  derived: 5,
  sameCharacter: 5,
  sameSemantic: 4,
  confusable: 2,
  samePhonetic: 2,
  sameTag: 2,
  homophone: 1,
  sameSyllables: 1,
  sameCategory: 1,
};

/** Famiglie per il filtro: un tipo può stare in più famiglie. */
export const FAMILIES = {
  significato: ['synonym', 'coordinate', 'related', 'hypernym', 'hyponym', 'sameField'],
  forma: ['sameCharacter', 'sameSemantic', 'samePhonetic'],
  suono: ['homophone', 'sameSyllables'],
  contrari: ['antonym'],
  derivati: ['derived'],
  confuse: ['confusable'],
  etichette: ['sameTag', 'sameCategory'],
} as const satisfies Record<string, readonly NetworkKind[]>;
export type FamilyKey = keyof typeof FAMILIES;

/** Criteri di ordine, scelti dall'utente. L'archivio viene sempre prima delle parole esterne. */
export const ORDERS = ['semantic', 'hsk', 'alpha'] as const;
export type MapOrder = (typeof ORDERS)[number];

/** Vicinanza di un nodo al centro: somma dei pesi dei tipi, più 2 per ogni vicino salvato in comune. */
export function closeness(node: MapNode, sharedSaved: number): number {
  const base = node.kinds.reduce((sum, k) => sum + KIND_WEIGHT[k], 0);
  return base + 2 * sharedSaved;
}

/**
 * Ordina i nodi secondo il criterio. L'archivio sta sempre prima delle parole esterne.
 * `shared` dice quanti vicini salvati ha ogni nodo in comune con il centro.
 */
export function orderNodes(
  nodes: readonly MapNode[],
  order: MapOrder,
  shared: ReadonlyMap<string, number>,
): MapNode[] {
  const score = new Map(nodes.map((n) => [n.id, closeness(n, shared.get(n.id) ?? 0)]));
  const cmp = (a: MapNode, b: MapNode): number => {
    if (a.inArchive !== b.inArchive) return a.inArchive ? -1 : 1;
    if (order === 'semantic') {
      const d = (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0);
      if (d !== 0) return d;
    } else if (order === 'hsk') {
      const la = a.hskLevel ?? 99;
      const lb = b.hskLevel ?? 99;
      if (la !== lb) return la - lb;
    }
    return a.simplified.localeCompare(b.simplified, 'zh');
  };
  return [...nodes].sort(cmp);
}

/** Vero se il nodo appartiene a una famiglia (almeno un suo tipo sta nella famiglia). */
export function inFamily(node: MapNode, family: FamilyKey): boolean {
  const members: readonly NetworkKind[] = FAMILIES[family];
  return node.kinds.some((k) => members.includes(k));
}

/** Numero deterministico in [0, 1) dalla stringa (FNV-1a). */
export function hash01(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 4294967296;
}

/**
 * Posizioni nel mondo della mappa (pixel a zoom 1), con il centro in (0, 0).
 * Le parole si dispongono a corone: le più vicine sulla corona interna. Dentro ogni corona le famiglie
 * stanno vicine tra loro (ordinate per angolo della famiglia), con un po' di disordine deterministico.
 */
export function worldLayout(
  ordered: readonly { id: string; kind: NetworkKind }[],
): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  let index = 0;
  let ring = 0;
  while (index < ordered.length) {
    const size = 8 + ring * 6;
    const slice = ordered.slice(index, index + size);
    index += size;
    const radius = 150 + ring * 58;
    const withAngle = slice
      .map((item) => ({ item, family: hash01(item.kind) * Math.PI * 2 }))
      .sort((a, b) => a.family - b.family);
    withAngle.forEach((entry, i) => {
      const jitter = (hash01(entry.item.id) - 0.5) * 0.22;
      const angle = (i / withAngle.length) * Math.PI * 2 + jitter;
      const r = radius + (hash01(`${entry.item.id}#r`) - 0.5) * 26;
      out.set(entry.item.id, { x: Math.cos(angle) * r, y: Math.sin(angle) * r });
    });
    ring++;
  }
  return out;
}

/**
 * Opacità di un nodo in base alla distanza, sullo schermo, dal centro della vista.
 * Vicino al centro della vista è pieno; lontano sbiadisce fino a un minimo leggibile.
 */
export function opacityAt(screenDistance: number, viewRadius: number): number {
  const t = Math.min(1, screenDistance / Math.max(1, viewRadius));
  return Math.max(0.22, 1 - t * 0.78);
}
