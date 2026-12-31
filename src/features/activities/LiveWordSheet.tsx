// Scheda di una parola toccata, completata con il catalogo quando serve.
import { useEffect, useRef, useState } from 'react';
import type { OpenWord } from './ActivityPlayer';
import type { useActivityWords } from './useActivityWords';
import { WordSheet } from './WordSheet';
import type { WordInfo } from './WordSheet';

/** Scheda che si completa con il catalogo se né l'archivio né il testo danno un significato. */
export function LiveWordSheet({
  word,
  words,
  onSpeak,
  onClose,
  onOpenLemma,
}: {
  word: OpenWord;
  words: ReturnType<typeof useActivityWords>;
  onSpeak?: () => void;
  onClose: () => void;
  onOpenLemma?: (lemmaId: string) => void;
}) {
  const [found, setFound] = useState<Partial<WordInfo> | null>(null);
  const base = words.info(word);
  const asked = useRef(false);
  const { lookUp } = words;
  const missing = !base.meaning;
  useEffect(() => {
    if (!missing || asked.current) return;
    asked.current = true;
    void lookUp(word.token.text).then((l) => {
      if (l?.meaningsIt?.length)
        setFound({
          meaning: l.meaningsIt.join('; '),
          origin: 'catalog',
          hskLevel: l.level,
          ...(base.pinyin ? {} : { pinyin: l.pinyin }),
        });
    });
  }, [missing, lookUp, word.token.text, base.pinyin]);
  const info: WordInfo = { ...base, ...(missing ? found : {}) };
  return (
    <WordSheet
      word={info}
      sentence={word.line.it}
      onAdd={() => words.addDraft(info)}
      onSpeak={onSpeak}
      onClose={onClose}
      onOpenLemma={onOpenLemma}
    />
  );
}
