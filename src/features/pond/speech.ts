// Voce e salti della mascotte: una frase per volta, che sparisce da sola, e un salto a ogni frase.
import { useCallback, useEffect, useState } from 'react';
import { reducedMotion } from '../../app/look';
import { pickPhrase } from './phrases';
import type { Occasion, PhraseId } from './phrases';

const TALK_MS = 3600;

export interface Speech {
  phrase: PhraseId | null;
  /** Cambia a ogni frase, anche quando la frase è la stessa. */
  n: number;
  speak: (what: Occasion | { phrase: PhraseId }) => void;
}

export function useSpeech(first: PhraseId | null = null, ms = TALK_MS): Speech {
  const [said, setSaid] = useState<{ phrase: PhraseId | null; n: number }>({
    phrase: first,
    n: 0,
  });
  useEffect(() => {
    if (!said.phrase) return;
    const timer = window.setTimeout(() => setSaid((s) => ({ ...s, phrase: null })), ms);
    return () => window.clearTimeout(timer);
  }, [said, ms]);
  const speak = useCallback<Speech['speak']>((what) => {
    setSaid((s) => ({
      phrase:
        typeof what === 'string' ? pickPhrase(what, s.phrase ?? undefined) : what.phrase,
      n: s.n + 1,
    }));
  }, []);
  return { ...said, speak };
}

/** Movimenti spenti: dal telefono, dall'app o solo per la mascotte. */
export const stillMascot = () =>
  reducedMotion() || document.documentElement.dataset.mascot === 'still';

/** Il salto della mascotte, con un movimento solo; niente se le animazioni sono spente. */
export function jump(el: Element | null, height = 22): void {
  if (!el || stillMascot()) return;
  el.animate?.(
    [
      { transform: 'translateY(0) rotate(0) scale(1)' },
      { transform: 'translateY(4%) rotate(3deg) scale(1.04, 0.94)', offset: 0.16 },
      { transform: `translateY(-${height}%) rotate(16deg) scale(1.02)`, offset: 0.48 },
      { transform: `translateY(-${height * 0.5}%) rotate(-8deg)`, offset: 0.7 },
      { transform: 'translateY(2%) rotate(-2deg) scale(1.03, 0.97)', offset: 0.88 },
      { transform: 'translateY(0) rotate(0) scale(1)' },
    ],
    { duration: 950, easing: 'ease-in-out' },
  );
}
