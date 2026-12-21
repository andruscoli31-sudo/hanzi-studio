// Rete di parole (passo 1): collegamenti calcolati dall'archivio al volo, senza salvarli. Funzioni pure, senza accesso ai dati.
import type { Lemma } from './model';
import { pinyinPlain } from './pinyin';

/** Prefisso dei tag che indicano il campo semantico (per esempio `campo:cibo`). */
export const FIELD_TAG_PREFIX = 'campo:';

export const NETWORK_KINDS = [
  'sameCharacter',
  'sameSemantic',
  'samePhonetic',
  'homophone',
  'sameSyllables',
  'sameField',
  'sameTag',
  'sameCategory',
  /** Relazioni salvate (tabella lemmaRelations): non calcolate, si aggiungono a mano. */
  'synonym',
  'antonym',
  'derived',
  'confusable',
  'related',
  'hypernym',
  'hyponym',
  'coordinate',
] as const;
/** Tipi calcolati dall'archivio: il resto arriva dalle relazioni salvate. */
export const SAVED_NETWORK_KINDS = [
  'synonym',
  'antonym',
  'derived',
  'confusable',
  'related',
  'hypernym',
  'hyponym',
  'coordinate',
] as const;
export type NetworkKind = (typeof NETWORK_KINDS)[number];

/** Lemma con i nomi dei suoi tag (il dato minimo per confrontarlo). */
export interface NetworkItem {
  lemma: Lemma;
  tagNames: readonly string[];
}

/** Componenti di un carattere, dall'indice dell'etimologia (null se la fonte non li dà). */
export interface CharComponents {
  semantic: string | null;
  phonetic: string | null;
}
export type ComponentLookup = (ch: string) => CharComponents | null;

export interface NetworkLink {
  lemma: Lemma;
  /** Che cosa hanno in comune: caratteri, componenti, nomi di tag o id di categoria. */
  shared: string[];
}

export interface NetworkGroup {
  kind: NetworkKind;
  links: NetworkLink[];
}

/** Caratteri cinesi distinti di un testo, nell'ordine di comparsa. */
export function hanCharacters(text: string): string[] {
  return [...new Set(text.match(/\p{Script=Han}/gu) ?? [])];
}

/** Sillabe senza toni (per confrontare la pronuncia ignorando il tono). */
function plainOf(lemma: Lemma): string {
  return lemma.pinyinPlain || pinyinPlain(lemma.pinyin);
}

function intersection(a: ReadonlySet<string>, b: ReadonlySet<string>): string[] {
  return [...a].filter((x) => b.has(x));
}

/** Componenti semantici e fonetici di tutti i caratteri di un lemma. */
function componentsOfLemma(lemma: Lemma, lookup: ComponentLookup) {
  const chars = hanCharacters(lemma.simplified);
  const semantic = new Set<string>();
  const phonetic = new Set<string>();
  for (const ch of chars) {
    const c = lookup(ch);
    if (c?.semantic) semantic.add(c.semantic);
    if (c?.phonetic) phonetic.add(c.phonetic);
  }
  return { chars: new Set(chars), semantic, phonetic };
}

/**
 * Collegamenti di una parola verso le altre dell'archivio, raggruppati per tipo.
 * Una parola può comparire in più gruppi: è una rete, non una classificazione.
 * `others` può contenere anche la parola stessa: viene esclusa per id.
 */
export function networkOf(
  target: NetworkItem,
  others: readonly NetworkItem[],
  lookup: ComponentLookup,
): NetworkGroup[] {
  const t = target.lemma;
  const tc = componentsOfLemma(t, lookup);
  const tPlain = plainOf(t);
  const tTags = new Set(target.tagNames);
  const buckets = new Map<NetworkKind, NetworkLink[]>();
  const add = (kind: NetworkKind, lemma: Lemma, shared: string[]) => {
    if (shared.length === 0) return;
    const list = buckets.get(kind) ?? [];
    list.push({ lemma, shared });
    buckets.set(kind, list);
  };

  for (const item of others) {
    const o = item.lemma;
    if (o.id === t.id) continue;
    const oc = componentsOfLemma(o, lookup);

    add('sameCharacter', o, intersection(tc.chars, oc.chars));
    add('sameSemantic', o, intersection(tc.semantic, oc.semantic));
    add('samePhonetic', o, intersection(tc.phonetic, oc.phonetic));

    if (t.pinyinNumeric && o.pinyinNumeric === t.pinyinNumeric) {
      add('homophone', o, [o.pinyinNumeric]);
    } else if (tPlain && plainOf(o) === tPlain) {
      add('sameSyllables', o, [o.pinyinNumeric]);
    }

    const oTags = item.tagNames;
    const shared = oTags.filter((n) => tTags.has(n));
    add(
      'sameField',
      o,
      shared.filter((n) => n.startsWith(FIELD_TAG_PREFIX)),
    );
    add(
      'sameTag',
      o,
      shared.filter((n) => !n.startsWith(FIELD_TAG_PREFIX)),
    );

    if (t.categoryId && o.categoryId === t.categoryId)
      add('sameCategory', o, [t.categoryId]);
  }

  const collator = (a: NetworkLink, b: NetworkLink) =>
    plainOf(a.lemma).localeCompare(plainOf(b.lemma)) ||
    a.lemma.simplified.localeCompare(b.lemma.simplified);

  return NETWORK_KINDS.filter((k) => buckets.has(k)).map((kind) => ({
    kind,
    links: (buckets.get(kind) ?? []).sort(collator),
  }));
}

/** Un vicino di una parola: il lemma e i tipi di collegamento che lo legano alla parola. */
export interface Neighbour {
  lemma: Lemma;
  kinds: NetworkKind[];
}

/**
 * Vicini di una parola, con i tipi di collegamento che li legano. Con `allowed` si tengono solo i tipi scelti;
 * un vicino che resta senza tipi esce. Ordine: prima i vicini con più legami, poi per pronuncia.
 */
export function neighboursOf(
  target: NetworkItem,
  others: readonly NetworkItem[],
  lookup: ComponentLookup,
  allowed?: ReadonlySet<NetworkKind>,
): Neighbour[] {
  const byId = new Map<string, Neighbour>();
  for (const group of networkOf(target, others, lookup)) {
    if (allowed && !allowed.has(group.kind)) continue;
    for (const link of group.links) {
      const entry = byId.get(link.lemma.id) ?? { lemma: link.lemma, kinds: [] };
      if (!entry.kinds.includes(group.kind)) entry.kinds.push(group.kind);
      byId.set(link.lemma.id, entry);
    }
  }
  return [...byId.values()].sort(
    (a, b) =>
      b.kinds.length - a.kinds.length ||
      plainOf(a.lemma).localeCompare(plainOf(b.lemma)) ||
      a.lemma.simplified.localeCompare(b.lemma.simplified),
  );
}

/** Parole disegnate al massimo: oltre questo numero la mappa diventa illeggibile. */
export const MAX_NODES = 16;
/** Tipi troppo ampi (stessa categoria, stessi tag): finiscono ultimi nella scelta. */
const BROAD: ReadonlySet<NetworkKind> = new Set(['sameTag', 'sameCategory']);

function byStrength(a: Neighbour, b: Neighbour): number {
  const specific = (n: Neighbour) => (n.kinds.some((k) => !BROAD.has(k)) ? 1 : 0);
  return specific(b) - specific(a) || b.kinds.length - a.kinds.length;
}

/**
 * Sceglie le parole da disegnare. Con un filtro attivo mostra prima quelle evidenziate,
 * poi completa con alcune attenuate, così il contrasto resta visibile.
 */
export function choose(all: Neighbour[], picked: ReadonlySet<NetworkKind>): Neighbour[] {
  const sorted = [...all].sort(byStrength);
  if (picked.size === 0) return sorted.slice(0, MAX_NODES);
  const hit = sorted.filter((n) => n.kinds.some((k) => picked.has(k)));
  const miss = sorted.filter((n) => !n.kinds.some((k) => picked.has(k)));
  const shownHit = hit.slice(0, MAX_NODES);
  return [...shownHit, ...miss.slice(0, MAX_NODES - shownHit.length)];
}

/** Relazione salvata già caricata, con il tipo come nella rete. */
export interface SavedLink {
  id: string;
  fromId: string;
  toId: string;
  kind: (typeof SAVED_NETWORK_KINDS)[number];
}

/**
 * Vicini della parola `centreId` dalle relazioni salvate (in entrambe le direzioni).
 * Un vicino già presente nei calcolati ottiene in più il tipo salvato.
 */
export function mergeSavedLinks(
  centreId: string,
  computed: readonly Neighbour[],
  saved: readonly SavedLink[],
  lemmaById: ReadonlyMap<string, Lemma>,
): Neighbour[] {
  const byId = new Map<string, Neighbour>(
    computed.map((n) => [n.lemma.id, { lemma: n.lemma, kinds: [...n.kinds] }]),
  );
  for (const link of saved) {
    if (link.fromId !== centreId && link.toId !== centreId) continue;
    const otherId = link.fromId === centreId ? link.toId : link.fromId;
    const lemma = lemmaById.get(otherId);
    if (!lemma) continue;
    const existing = byId.get(otherId) ?? { lemma, kinds: [] };
    if (!existing.kinds.includes(link.kind)) existing.kinds.push(link.kind);
    byId.set(otherId, existing);
  }
  return [...byId.values()];
}

/**
 * Posizioni dei vicini intorno al centro (50, 50), in percentuale del riquadro.
 * Non sono casuali a ogni visita: la posizione dipende dall'id, quindi la mappa non cambia da sola.
 * Un passo di separazione allontana i nodi che si sovrappongono e li tiene dentro il riquadro.
 */
export function scatterLayout(
  ids: readonly string[],
  minDistance = 15,
): Map<string, { x: number; y: number }> {
  const pos = ids.map((id) => {
    const a = hash01(id) * Math.PI * 2;
    const r = 30 + hash01(`${id}#r`) * 12;
    return { id, x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) };
  });
  for (let step = 0; step < 60; step++) {
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const a = pos[i]!;
        const b = pos[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        if (d >= minDistance) continue;
        const push = (minDistance - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
    for (const p of pos) {
      const dx = p.x - 50;
      const dy = p.y - 50;
      const d = Math.hypot(dx, dy) || 0.0001;
      // Tiene il nodo fuori dalla parola centrale e dentro il riquadro.
      const min = 28;
      const max = 42;
      const clamped = Math.min(max, Math.max(min, d));
      p.x = 50 + (dx / d) * clamped;
      p.y = 50 + (dy / d) * clamped;
    }
  }
  return new Map(pos.map((p) => [p.id, { x: p.x, y: p.y }]));
}

/** Numero deterministico in [0, 1) dalla stringa (FNV-1a). */
function hash01(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 4294967296;
}
