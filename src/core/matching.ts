// Accoppiamento nel ripasso: sei parole a sinistra, sei risposte a destra; ogni coppia è una risposta a sé e aggiorna solo la sua parola.
import type { Competency, Lemma, Rating } from './model';
import { meaningText } from './lemmaText';
import { shuffle } from './exercises';

/** Due varianti: carattere ↔ traduzione (riconoscimento) e carattere ↔ pinyin (pinyin). */
export type MatchingVariant = 'meaning' | 'pinyin';

export const MATCHING_PAIRS = 5;

export interface MatchingRound {
  variant: MatchingVariant;
  /** Parole a sinistra (caratteri), nell'ordine in cui compaiono. */
  left: { lemmaId: string; text: string; other: string }[];
  /** Risposte a destra (traduzioni o pinyin), in ordine mescolato. */
  right: { lemmaId: string; text: string }[];
}

/** Competenza che riceve l'esito di ciascuna coppia. */
export function matchingCompetency(variant: MatchingVariant): Competency {
  return variant === 'meaning' ? 'recognition' : 'pinyin';
}

/**
 * Costruisce un giro con le prime parole che hanno il dato richiesto (significato o pinyin).
 * Servono almeno due parole, altrimenti non c'è accoppiamento.
 */
export function buildMatchingRound(
  lemmas: readonly Lemma[],
  variant: MatchingVariant,
  rng: () => number,
): MatchingRound | null {
  const usable = lemmas.filter((l) =>
    variant === 'meaning' ? meaningText(l).trim() !== '' : l.pinyin.trim() !== '',
  );
  const chosen = usable.slice(0, MATCHING_PAIRS);
  if (chosen.length < 2) return null;
  const answerText = (l: Lemma) => (variant === 'meaning' ? meaningText(l) : l.pinyin);
  return {
    variant,
    left: chosen.map((l) => ({
      lemmaId: l.id,
      text: l.simplified,
      // La terza voce (pinyin per la coppia carattere-significato, e viceversa), mostrata per un secondo.
      other: variant === 'meaning' ? l.pinyin : meaningText(l),
    })),
    right: shuffle(chosen, rng).map((l) => ({ lemmaId: l.id, text: answerText(l) })),
  };
}

/** Esito di una coppia: ricordato solo per la sua parola. */
export interface MatchingOutcome {
  lemmaId: string;
  correct: boolean;
  /** Errore = Di nuovo (1); corretta = Bene (3). */
  rating: Rating;
}

/**
 * `answer[i]` è l'indice, nella colonna di destra, scelto per la parola i della colonna di sinistra
 * (`null` se non è stata abbinata). Corretta solo se punta alla stessa parola.
 */
export function evaluateMatching(
  round: MatchingRound,
  answer: readonly (number | null)[],
): MatchingOutcome[] {
  return round.left.map((l, i) => {
    const picked = answer[i];
    const correct =
      picked !== null &&
      picked !== undefined &&
      round.right[picked]?.lemmaId === l.lemmaId;
    return { lemmaId: l.lemmaId, correct, rating: correct ? 3 : 1 };
  });
}
