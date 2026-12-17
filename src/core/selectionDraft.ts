// Selezione di testo → bozza: estrae la parola cinese dalla selezione e dice se va aggiunta, già presente o da correggere.
import type { Lemma } from './model';

/** Lunghezza massima di una parola in caratteri: oltre, la selezione è una frase, non una parola. */
export const MAX_SELECTION_CHARS = 8;

export type SelectionCandidate =
  { kind: 'word'; zh: string } | { kind: 'none' } | { kind: 'tooLong'; length: number };

const HAN_RUN = /\p{Script=Han}+/gu;

/**
 * Dalla selezione prende i caratteri cinesi. Se ci sono più gruppi di caratteri, la selezione va ridotta
 * a una sola parola: il primo gruppo è scelto solo quando è l'unico.
 */
export function selectionCandidate(text: string): SelectionCandidate {
  const runs = text.match(HAN_RUN) ?? [];
  const [first] = runs;
  if (first === undefined) return { kind: 'none' };
  if (runs.length > 1 || first.length > MAX_SELECTION_CHARS)
    return { kind: 'tooLong', length: runs.join('').length };
  return { kind: 'word', zh: first };
}

/** La parola esiste già in archivio (non archiviata) con gli stessi caratteri. */
export function findExisting(zh: string, lemmas: readonly Lemma[]): Lemma | undefined {
  return lemmas.find((l) => !l.archived && l.simplified === zh);
}
