// Aggiunta automatica delle parole HSK: quando le parole nuove scendono sotto la soglia, si aggiunge la decina successiva della lista.
import type { HskIndex, HskEntry } from './hskList';
import type { Lemma, SrsState } from './model';

export const HSK_AUTO_THRESHOLD = { min: 1, max: 100, default: 10 } as const;
/** Livello scelto al primo avvio: l'aggiunta automatica comincia da qui. */
export const SETTING_START_LEVEL = 'srs.startLevel';
/** Quante parole si aggiungono a ogni volta («la prossima decina»). */
export const HSK_AUTO_BATCH = 10;

/** Parole nuove: lemmi non archiviati senza nessuna risposta data (nessuno stato di ripasso con risposte). */
export function countNewLemmas(
  lemmas: readonly Pick<Lemma, 'id' | 'archived'>[],
  states: readonly Pick<SrsState, 'lemmaId' | 'reps'>[],
): number {
  const started = new Set(states.filter((s) => s.reps > 0).map((s) => s.lemmaId));
  return lemmas.filter((l) => !l.archived && !started.has(l.id)).length;
}

/**
 * Le parole da aggiungere: nessuna se le nuove sono già almeno `threshold`; altrimenti le prossime `batch`
 * della lista (ordine di livello e frequenza) che non sono già nell'archivio, nemmeno archiviate.
 */
export function planAutoAdd(
  index: HskIndex,
  existing: ReadonlySet<string>,
  newCount: number,
  threshold: number,
  batch: number = HSK_AUTO_BATCH,
  startLevel = 1,
): HskEntry[] {
  if (newCount >= threshold) return [];
  // Prima dal livello di partenza in su; i livelli più bassi solo quando quelli sono finiti.
  const ordered = [
    ...index.entries.filter((e) => e.level >= startLevel),
    ...index.entries.filter((e) => e.level < startLevel),
  ];
  const picked: HskEntry[] = [];
  const seen = new Set<string>();
  for (const entry of ordered) {
    if (picked.length >= batch) break;
    if (existing.has(entry.zh) || seen.has(entry.zh)) continue;
    seen.add(entry.zh);
    picked.push(entry);
  }
  return picked;
}

/** Riepilogo dell'ultima aggiunta, mostrato nella Home. */
export interface HskAutoAddSummary {
  at: string;
  count: number;
  /** Livello più basso e più alto tra le parole aggiunte (7 = fascia 7–9). */
  fromLevel: number;
  toLevel: number;
  words: string[];
}

export function summarizeAutoAdd(
  entries: readonly HskEntry[],
  at: string,
): HskAutoAddSummary {
  const levels = entries.map((e) => e.level);
  return {
    at,
    count: entries.length,
    fromLevel: Math.min(...levels),
    toLevel: Math.max(...levels),
    words: entries.map((e) => e.zh),
  };
}
