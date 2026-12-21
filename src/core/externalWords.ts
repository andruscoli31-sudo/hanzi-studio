// Parole esterne (fase 8): pianificazione pura dell'importazione delle relazioni. Le parole non in archivio diventano parole esterne.
import type { SavedRelationKind } from './model';

/** Prefisso degli id di parola esterna nelle relazioni (`ext:<id>`), per distinguerli dai lemmi. */
export const EXTERNAL_PREFIX = 'ext:';
export const externalRef = (id: string): string => EXTERNAL_PREFIX + id;
export const isExternalRef = (ref: string): boolean => ref.startsWith(EXTERNAL_PREFIX);
/** Id della parola esterna da un riferimento `ext:<id>`. */
export const externalIdOf = (ref: string): string => ref.slice(EXTERNAL_PREFIX.length);

/** Tipi simmetrici: «A … B» vale anche per «B … A». Iponimo, iperonimo e derivato sono direzionali. */
const SYMMETRIC: ReadonlySet<SavedRelationKind> = new Set([
  'synonym',
  'antonym',
  'confusable',
  'related',
  'coordinate',
]);

/** Un estremo della relazione: un id già noto (lemma o `ext:`), oppure una parola nuova da creare. */
export type Endpoint = { ref: string } | { newWord: string };

export interface PlannedRelation {
  from: Endpoint;
  to: Endpoint;
  kind: SavedRelationKind;
}

export interface PlannedWord {
  simplified: string;
  pinyin: string;
  gloss: string;
}

export interface ImportPlanInput {
  pairs: readonly { from: string; to: string; kind: SavedRelationKind }[];
  /** Parole della fonte: carattere semplificato → [pinyin, significato]. */
  words: Readonly<Record<string, readonly [string, string]>>;
  lemmas: readonly { id: string; simplified: string }[];
  externals: readonly { id: string; simplified: string }[];
  /** Relazioni già salvate, con gli id come sono nel database (lemma o `ext:`). */
  existing: readonly { fromId: string; toId: string; kind: SavedRelationKind }[];
}

export interface ImportPlan {
  /** Parole non presenti né in archivio né tra le esterne: da creare. */
  newWords: PlannedWord[];
  relations: PlannedRelation[];
  /** Coppie che collegano una parola a se stessa. */
  selfLinks: number;
  /** Coppie già presenti (in qualunque direzione, se il tipo è simmetrico). */
  duplicates: number;
}

/** Chiave di un estremo: l'id se è già noto, altrimenti la parola nuova. */
function keyOf(e: Endpoint): string {
  return 'ref' in e ? e.ref : `new:${e.newWord}`;
}

function pairKey(a: string, b: string, kind: SavedRelationKind): string {
  return SYMMETRIC.has(kind) && a > b ? `${b}|${a}|${kind}` : `${a}|${b}|${kind}`;
}

/**
 * Pianifica l'importazione. Le parole dell'archivio hanno la precedenza; le altre diventano parole esterne,
 * già presenti o nuove. Non scrive nulla: il repository applica il piano in una sola transazione.
 */
export function planWordImport(input: ImportPlanInput): ImportPlan {
  const lemmaBySimp = new Map(input.lemmas.map((l) => [l.simplified, l.id]));
  const externalBySimp = new Map(input.externals.map((e) => [e.simplified, e.id]));
  const newWords = new Map<string, PlannedWord>();
  const seen = new Set<string>();
  for (const e of input.existing) seen.add(pairKey(e.fromId, e.toId, e.kind));

  const endpoint = (simp: string): Endpoint => {
    const lemmaId = lemmaBySimp.get(simp);
    if (lemmaId) return { ref: lemmaId };
    const extId = externalBySimp.get(simp);
    if (extId) return { ref: externalRef(extId) };
    if (!newWords.has(simp)) {
      const [pinyin = '', gloss = ''] = input.words[simp] ?? [];
      newWords.set(simp, { simplified: simp, pinyin, gloss });
    }
    return { newWord: simp };
  };

  const plan: ImportPlan = {
    newWords: [],
    relations: [],
    selfLinks: 0,
    duplicates: 0,
  };
  for (const p of input.pairs) {
    if (p.from === p.to) {
      plan.selfLinks++;
      continue;
    }
    const from = endpoint(p.from);
    const to = endpoint(p.to);
    const key = pairKey(keyOf(from), keyOf(to), p.kind);
    if (seen.has(key)) {
      plan.duplicates++;
      continue;
    }
    seen.add(key);
    plan.relations.push({ from, to, kind: p.kind });
  }
  plan.newWords = [...newWords.values()];
  return plan;
}
