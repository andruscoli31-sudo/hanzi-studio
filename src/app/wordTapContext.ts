// Contesto delle parole toccabili: divisione delle frasi e apertura della scheda.
import { createContext } from 'react';
import type { Token } from '../core/reader';
import type { OpenWord } from '../features/activities/ActivityPlayer';

export interface WordTap {
  /** Chiede di preparare l'archivio: si fa solo se sullo schermo c'è una frase. */
  need: () => void;
  tokens: ((zh: string) => Token[]) | null;
  open: (word: OpenWord) => void;
}

export const WordTapContext = createContext<WordTap | null>(null);
