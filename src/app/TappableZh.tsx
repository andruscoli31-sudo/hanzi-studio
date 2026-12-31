// Frase cinese con le parole toccabili: ogni parola apre la sua scheda (significato, traduzione della frase, Bozze).
import { useContext, useEffect } from 'react';
import { WordTapContext } from './wordTapContext';

interface Props {
  text: string;
  /** Traduzione della frase: la scheda la mostra su richiesta. */
  translation?: string;
  /** Parola da mettere in evidenza (quella che si sta studiando). */
  highlight?: string;
}

export function TappableZh({ text, translation = '', highlight }: Props) {
  const tap = useContext(WordTapContext);
  const need = tap?.need;
  useEffect(() => need?.(), [need]);
  const tokens = tap?.tokens?.(text);
  // Senza l'archivio pronto (o fuori dall'app, nei test) resta il testo semplice.
  if (!tap || !tokens) return <>{text}</>;
  return (
    <>
      {tokens.map((token) =>
        token.kind === 'other' ? (
          token.text
        ) : (
          <button
            key={token.start}
            type="button"
            className="tap-word"
            data-mark={(highlight && token.text.includes(highlight)) || undefined}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              tap.open({
                token,
                lineIndex: 0,
                pinyin: null,
                line: { zh: text, pinyin: '', it: translation },
              });
            }}
          >
            {token.text}
          </button>
        ),
      )}
    </>
  );
}
