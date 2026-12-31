// Una sola scheda parola per tutta l'app, aperta dalle frasi toccabili (TappableZh).
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { LiveWordSheet } from '../features/activities/LiveWordSheet';
import { useActivityWords } from '../features/activities/useActivityWords';
import type { OpenWord } from '../features/activities/ActivityPlayer';
import { LemmaSheet } from '../features/study/LemmaSheet';
import type { Lemma } from '../core/model';
import { useData } from './DataContext';
import { recordingOf, speakWord } from './wordRecordings';
import { WordTapContext } from './wordTapContext';

interface Opened {
  word: OpenWord;
  path: string;
}

type Words = ReturnType<typeof useActivityWords>;

export function WordTapProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [needed, setNeeded] = useState(false);
  const [words, setWords] = useState<Words | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [lemma, setLemma] = useState<{ lemma: Lemma; path: string } | null>(null);
  const need = useCallback(() => setNeeded(true), []);
  const open = useCallback(
    (word: OpenWord) => setOpened({ word, path: pathname }),
    [pathname],
  );
  const tokens = words?.ready ? words.tools.tokens : null;
  const value = useMemo(() => ({ need, tokens, open }), [need, tokens, open]);
  // Cambiando pagina la scheda si chiude da sola.
  const current = opened?.path === pathname ? opened : null;

  return (
    <WordTapContext.Provider value={value}>
      {children}
      {needed && <Engine onReady={setWords} />}
      {current &&
        words &&
        createPortal(
          // I tocchi nella scheda non devono arrivare alla carta che sta sotto.
          <div className="word-tap" onClick={(e) => e.stopPropagation()}>
            <Sheet
              key={current.word.token.text}
              opened={current}
              words={words}
              onClose={() => setOpened(null)}
              onOpenLemma={(l) => {
                setOpened(null);
                setLemma({ lemma: l, path: pathname });
              }}
            />
          </div>,
          document.body,
        )}
      {lemma?.path === pathname &&
        createPortal(
          <div className="word-tap" onClick={(e) => e.stopPropagation()}>
            <LemmaSheet lemma={lemma.lemma} onClose={() => setLemma(null)} />
          </div>,
          document.body,
        )}
    </WordTapContext.Provider>
  );
}

function Engine({ onReady }: { onReady: (words: Words) => void }) {
  const words = useActivityWords(undefined);
  const { ready, tools, info, lookUp, addDraft } = words;
  useEffect(() => {
    onReady({ ready, tools, info, lookUp, addDraft });
  }, [onReady, ready, tools, info, lookUp, addDraft]);
  return null;
}

function Sheet({
  opened,
  words,
  onClose,
  onOpenLemma,
}: {
  opened: Opened;
  words: Words;
  onClose: () => void;
  onOpenLemma: (lemma: Lemma) => void;
}) {
  const { repo } = useData();
  const zh = opened.word.token.text;
  return (
    <LiveWordSheet
      word={opened.word}
      words={words}
      onSpeak={recordingOf(zh) ? () => speakWord(zh) : undefined}
      onClose={onClose}
      onOpenLemma={(id) =>
        void repo.findLemmasInText(zh).then((found) => {
          const lemma = found.find((l) => l.id === id);
          if (lemma) onOpenLemma(lemma);
        })
      }
    />
  );
}
