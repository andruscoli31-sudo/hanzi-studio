// Modello HSK 3.0: conversione dei livelli del vecchio HSK 2.0 in tag hsk2.0-n (funzioni pure, vedi docs/modello-hsk.md).
import type { Lemma, LemmaTag, Tag } from './model';

/** Tag che conserva un livello del vecchio HSK 2.0 senza mescolarlo con la scala HSK 3.0. */
export function hsk2Tag(level: number): string {
  return `hsk2.0-${level}`;
}

export interface Hsk2Conversion {
  lemmas: Lemma[];
  /** Tag nuovi da creare (quelli già esistenti con lo stesso nome si riusano). */
  newTags: Tag[];
  newLinks: LemmaTag[];
  /** Un elemento per ogni lemma cambiato, da scrivere nel log degli eventi. */
  changes: { lemmaId: string; from: number; tag: string }[];
}

/**
 * Converte i lemmi salvati con la scala HSK 2.0 (prima della fase 5, livelli 1–6): il livello diventa
 * null, la provenienza sparisce e il lemma riceve il tag `hsk2.0-n`. I lemmi senza livello restano uguali.
 * Usata dalla migrazione Dexie v4 → v5 e dal ripristino dei backup creati prima della v5.
 */
export function convertHsk2Levels(
  lemmas: readonly Lemma[],
  tags: readonly Tag[],
  links: readonly LemmaTag[],
  newId: () => string,
): Hsk2Conversion {
  const byName = new Map(tags.map((t) => [t.name, t]));
  const linked = new Set(links.map((l) => `${l.lemmaId}|${l.tagId}`));
  const newTags: Tag[] = [];
  const newLinks: LemmaTag[] = [];
  const changes: Hsk2Conversion['changes'] = [];
  const out = lemmas.map((lemma) => {
    const level = lemma.hskLevel as number | null;
    if (level === null || level === undefined) return lemma;
    const name = hsk2Tag(level);
    let tag = byName.get(name);
    if (!tag) {
      tag = { id: newId(), name };
      byName.set(name, tag);
      newTags.push(tag);
    }
    if (!linked.has(`${lemma.id}|${tag.id}`)) {
      linked.add(`${lemma.id}|${tag.id}`);
      newLinks.push({ lemmaId: lemma.id, tagId: tag.id });
    }
    changes.push({ lemmaId: lemma.id, from: level, tag: name });
    const next: Lemma = { ...lemma, hskLevel: null };
    delete next.hskLevelSource;
    return next;
  });
  return { lemmas: out, newTags, newLinks, changes };
}
