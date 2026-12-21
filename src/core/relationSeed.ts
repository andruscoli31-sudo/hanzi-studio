// Importazione della piccola base di relazioni fornita con l'app: solo coppie di parole già presenti nell'archivio, senza doppioni.
import type { SavedRelationKind } from './model';

/** Coppia della base: le parole sono cercate per carattere semplificato, non per id. */
export interface SeedPair {
  from: string;
  to: string;
  kind: SavedRelationKind;
}

export interface SeedLemma {
  id: string;
  simplified: string;
}

export interface SeedExisting {
  fromId: string;
  toId: string;
  kind: SavedRelationKind;
}

export interface SeedPlan {
  toCreate: { fromId: string; toId: string; kind: SavedRelationKind }[];
  /** Coppie in cui una delle due parole non è nell'archivio. */
  missing: number;
  /** Coppie già presenti (in qualunque direzione, se il tipo è simmetrico). */
  duplicates: number;
}

/** I tipi simmetrici: «A sinonimo di B» vale anche per «B sinonimo di A». Il derivato no. */
const SYMMETRIC: ReadonlySet<SavedRelationKind> = new Set([
  'synonym',
  'antonym',
  'confusable',
]);

export function planSeedImport(
  pairs: readonly SeedPair[],
  lemmas: readonly SeedLemma[],
  existing: readonly SeedExisting[],
): SeedPlan {
  const idBySimplified = new Map(lemmas.map((l) => [l.simplified, l.id]));
  const seen = new Set<string>();
  const keyOf = (a: string, b: string, kind: SavedRelationKind) =>
    SYMMETRIC.has(kind) && a > b ? `${b}|${a}|${kind}` : `${a}|${b}|${kind}`;
  for (const e of existing) seen.add(keyOf(e.fromId, e.toId, e.kind));

  const plan: SeedPlan = { toCreate: [], missing: 0, duplicates: 0 };
  for (const p of pairs) {
    const fromId = idBySimplified.get(p.from);
    const toId = idBySimplified.get(p.to);
    if (!fromId || !toId || fromId === toId) {
      plan.missing++;
      continue;
    }
    const key = keyOf(fromId, toId, p.kind);
    if (seen.has(key)) {
      plan.duplicates++;
      continue;
    }
    seen.add(key);
    plan.toCreate.push({ fromId, toId, kind: p.kind });
  }
  return plan;
}
