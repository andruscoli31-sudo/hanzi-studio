// Approfondimento di una parola: tendina dal basso, trascinando in alto diventa schermo intero; cerca un'altra parola, frasi e testi con la parola evidenziata, etimologia.
import { TappableZh } from '../../app/TappableZh';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Search } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { DEFAULT_SEARCH } from '../../core/search';
import { meaningText } from '../../core/lemmaText';
import type { Lemma } from '../../core/model';
import type { ReadingText } from '../../core/reader';
import { TonedPinyin } from '../../app/Pinyin';
import { EtymologyPanel } from './EtymologyPanel';
import { EvolutionPanel } from './EvolutionPanel';
import { EncountersSection } from '../bridge/EncountersSection';

interface Props {
  lemma: Lemma;
  onClose: () => void;
  /** Prima di passare a Interactive: salva il punto e restituisce l'indirizzo a cui tornare. */
  beforeLeave?: () => Promise<string>;
}

/** Spezza il testo attorno alla parola, così la parola può essere evidenziata. */
function highlightParts(text: string, word: string): { text: string; hit: boolean }[] {
  if (!word) return [{ text, hit: false }];
  return text.split(word).flatMap((part, i, all) => {
    const pieces = [{ text: part, hit: false }];
    if (i < all.length - 1) pieces.push({ text: word, hit: true });
    return pieces;
  });
}

export function DeepenSheet({ lemma: initial, onClose, beforeLeave }: Props) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [current, setCurrent] = useState<Lemma>(initial);
  const [full, setFull] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Lemma[]>([]);
  const dragStart = useRef<number | null>(null);

  // Ricerca di un'altra parola nell'archivio.
  useEffect(() => {
    let alive = true;
    const q = query.trim();
    if (!q) return;
    void repo.search({ ...DEFAULT_SEARCH, query: q }).then((items) => {
      if (alive) setResults(items.slice(0, 8).map((i) => i.lemma));
    });
    return () => {
      alive = false;
    };
  }, [query, repo]);
  const visibleResults = query.trim() ? results : [];

  const { data: examples } = useRepoQuery(
    (r) => r.listExamples(current.id),
    [current.id],
  );
  const { data: texts } = useRepoQuery(
    async (r) => (await r.listTexts()) as ReadingText[],
    [],
  );

  const sentences = useMemo(
    () => (examples ?? []).filter((e) => e.chinese.includes(current.simplified)),
    [examples, current.simplified],
  );
  const foundTexts = useMemo(
    () => (texts ?? []).filter((tx) => tx.body.includes(current.simplified)),
    [texts, current.simplified],
  );

  const onPointerDown = (e: ReactPointerEvent) => {
    dragStart.current = e.clientY;
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    if (dragStart.current === null) return;
    const dy = e.clientY - dragStart.current;
    dragStart.current = null;
    if (dy < -60) setFull(true);
    else if (dy > 80) {
      if (full) setFull(false);
      else onClose();
    }
  };

  const sheetClass = `deepen${full ? ' deepen--full' : ''}`;

  return (
    <div className="deepen-backdrop" onClick={full ? undefined : onClose}>
      <section
        className={sheetClass}
        role="dialog"
        aria-modal="true"
        aria-label={t('deepen.title')}
        data-testid="deepen-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="deepen__grip"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          role="presentation"
        />
        <header className="deepen__top">
          <button
            type="button"
            className="deepen__back"
            aria-label={t('deepen.back')}
            onClick={() => (full ? setFull(false) : onClose())}
          >
            <ArrowLeft aria-hidden="true" />
          </button>
          <label className="deepen__search">
            <Search aria-hidden="true" size={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('deepen.searchPlaceholder')}
              aria-label={t('deepen.searchPlaceholder')}
            />
          </label>
        </header>

        {visibleResults.length > 0 && (
          <ul className="deepen__results">
            {visibleResults.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => {
                    setCurrent(l);
                    setQuery('');
                  }}
                >
                  <span className="hanzi" lang="zh-CN">
                    {l.simplified}
                  </span>
                  <TonedPinyin text={l.pinyin} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="deepen__hero">
          <p className="deepen__hanzi hanzi" lang="zh-CN" data-testid="deepen-word">
            {current.simplified}
          </p>
          <p className="deepen__pinyin">
            <TonedPinyin text={current.pinyin} />
          </p>
          <p className="deepen__meaning">{meaningText(current)}</p>
        </div>

        <EncountersSection
          zh={current.simplified}
          headingClass="deepen__h"
          beforeLeave={beforeLeave}
        />

        <h2 className="deepen__h">{t('deepen.sentences')}</h2>
        {sentences.length === 0 && foundTexts.length === 0 && (
          <p className="muted">{t('deepen.noSentences')}</p>
        )}
        <ul className="deepen__list">
          {sentences.map((e) => (
            <li key={e.id} className="hanzi" lang="zh-CN">
              <TappableZh
                text={e.chinese}
                translation={e.translationIt}
                highlight={current.simplified}
              />
              <div className="deepen__tr">{e.translationIt}</div>
            </li>
          ))}
          {foundTexts.map((tx) => (
            <li key={tx.id}>
              <strong>{tx.title}</strong>
              <div className="hanzi" lang="zh-CN">
                {highlightParts(
                  tx.body.slice(
                    Math.max(0, tx.body.indexOf(current.simplified) - 20),
                    tx.body.indexOf(current.simplified) + current.simplified.length + 20,
                  ),
                  current.simplified,
                ).map((p, i) =>
                  p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>,
                )}
              </div>
            </li>
          ))}
        </ul>

        <EvolutionPanel word={current.simplified} />

        <EtymologyPanel word={current.simplified} />

        {current.notes.trim() && (
          <>
            <h2 className="deepen__h">{t('deepen.etymology')}</h2>
            <p className="deepen__etym">{current.notes.trim()}</p>
          </>
        )}
      </section>
    </div>
  );
}
