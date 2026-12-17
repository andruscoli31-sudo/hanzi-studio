// Area di scrittura a mano: hanzi-writer verifica ogni tratto e l'ordine; candidati e feedback a fine esercizio.
import HanziWriter from 'hanzi-writer';
import type { StrokeData } from 'hanzi-writer';
import { Eraser, Expand, Minimize2, Play, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  HINT_AFTER_MISSES,
  charsToWrite,
  classifyMistake,
  compareCandidate,
  emptyWrittenChar,
  evaluateWriting,
  rankCandidates,
} from '../../core/handwriting';
import type {
  CharStrokes,
  Point,
  WritingOutcome,
  WrittenChar,
} from '../../core/handwriting';
import { loadPool, loadStrokes } from '../../app/strokeData';
import type { CharacterData, StrokeLoader } from '../../app/strokeData';

interface Props {
  /** Caratteri attesi (il lemma). */
  word: string;
  /** Pinyin del lemma, mostrato solo dopo la risposta. */
  wordPinyin: string;
  /** Caratteri dell'archivio tra cui cercare i candidati. */
  poolChars: readonly string[];
  /** Pinyin dei caratteri, per mostrarlo accanto ai candidati. */
  pinyinOf: ReadonlyMap<string, string>;
  /** Chiamato una sola volta, quando l'esercizio finisce (completato o «Non lo so»). */
  onDone: (outcome: WritingOutcome) => void;
  loader?: StrokeLoader;
  /** Dimensione del riquadro in pixel (i test la fissano). */
  size?: number;
}

/** Numero massimo di caratteri dell'archivio confrontati per i candidati. */
export const POOL_LIMIT = 400;

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function WritingPad({
  word,
  wordPinyin,
  poolChars,
  pinyinOf,
  onDone,
  loader = loadStrokes,
  size: fixedSize,
}: Props) {
  const { t } = useTranslation();
  const chars = useState(() => charsToWrite(word))[0];
  const [index, setIndex] = useState(0);
  const [written, setWritten] = useState<WrittenChar[]>([]);
  const [accepted, setAccepted] = useState(0);
  const [status, setStatus] = useState('');
  const [missing, setMissing] = useState(false);
  const [outcome, setOutcome] = useState<WritingOutcome | null>(null);
  const [chosen, setChosen] = useState<{ index: number; char: string } | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [strokeTotal, setStrokeTotal] = useState(0);

  const target = useRef<HTMLDivElement>(null);
  const refTarget = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const refWriter = useRef<HanziWriter | null>(null);
  const data = useRef<CharacterData | null>(null);
  const current = useRef<WrittenChar | null>(null);
  /** Tratti del carattere corrente, solo in memoria: servono ai candidati e non si salvano mai. */
  const acceptedStrokes = useRef<Point[][]>([]);
  const lastMistakes = useRef<Point[][]>([]);
  const strokesByChar = useRef<Point[][][]>([]);
  const pool = useRef<CharStrokes[]>([]);
  const finished = useRef(false);

  const size = fixedSize ?? (fullscreen ? 340 : 260);

  // Caratteri dell'archivio per i candidati: si caricano in sottofondo (restano anche per l'uso offline).
  useEffect(() => {
    let alive = true;
    const list = [...new Set([...chars, ...poolChars])].slice(0, POOL_LIMIT);
    void loadPool(list, loader).then((p) => {
      if (alive) pool.current = p;
    });
    return () => {
      alive = false;
    };
  }, [chars, poolChars, loader]);

  const finish = useCallback(
    (all: WrittenChar[]) => {
      if (finished.current) return;
      finished.current = true;
      writer.current?.cancelQuiz();
      const started = performance.now();
      // Il carattere atteso è nella lista (è il primo caricato): può comparire, ma non è favorito.
      const candidates = all.map((_, i) =>
        rankCandidates(strokesByChar.current[i] ?? [], pool.current, 3).map(
          (c) => c.char,
        ),
      );
      const recognitionMs = Math.round((performance.now() - started) * 10) / 10;
      const result: WritingOutcome = {
        chars: all,
        ...evaluateWriting(all),
        candidates,
        recognitionMs,
      };
      setOutcome(result);
      onDone(result);
    },
    [onDone],
  );

  const startQuiz = useCallback(
    (from: number) => {
      const w = writer.current;
      const d = data.current;
      if (!w || !d) return;
      setAccepted(from);
      w.quiz({
        quizStartStrokeNum: from,
        showHintAfterMisses: HINT_AFTER_MISSES,
        leniency: 1,
        onCorrectStroke: (s: StrokeData) => {
          acceptedStrokes.current = [...acceptedStrokes.current, s.drawnPath.points];
          lastMistakes.current = [];
          setAccepted(s.strokeNum + 1);
          setStatus(
            t('writing.strokeOk', { n: s.strokeNum + 1, total: d.strokes.length }),
          );
        },
        onMistake: (s: StrokeData) => {
          const c = current.current;
          if (!c) return;
          lastMistakes.current = [...lastMistakes.current, s.drawnPath.points];
          const medians = d.medians.map((m) => m.map(([x, y]) => ({ x, y })));
          const { kind } = classifyMistake(
            s.drawnPath.points,
            medians,
            s.strokeNum,
            s.isBackwards,
          );
          c[kind] += 1;
          if (s.mistakesOnStroke === HINT_AFTER_MISSES) c.hints += 1;
          setStatus(t(`writing.mistake.${kind}`, { n: s.strokeNum + 1 }));
        },
        onComplete: () => {
          const c = current.current;
          if (!c) return;
          c.completed = true;
          strokesByChar.current[index] = acceptedStrokes.current;
          const all = [...written, { ...c }];
          setWritten(all);
          if (index + 1 < chars.length) {
            setIndex(index + 1);
          } else {
            finish(all);
          }
        },
      });
    },
    [t, index, written, chars.length, finish],
  );

  // Un HanziWriter per carattere: si ricrea quando si passa al carattere successivo.
  useEffect(() => {
    const el = target.current;
    const char = chars[index];
    if (!el || !char || finished.current) return;
    let alive = true;
    el.innerHTML = '';
    acceptedStrokes.current = [];
    lastMistakes.current = [];
    void loader(char).then((d) => {
      if (!alive) return;
      if (!d) {
        setMissing(true);
        return;
      }
      data.current = d;
      setStrokeTotal(d.strokes.length);
      current.current = emptyWrittenChar(char, d.strokes.length);
      writer.current = HanziWriter.create(el, char, {
        width: size,
        height: size,
        padding: 12,
        showCharacter: false,
        showOutline: false,
        drawingWidth: 22,
        renderer: 'svg',
        charDataLoader: (_c, onLoad) => onLoad(d),
      });
      startQuiz(0);
    });
    return () => {
      alive = false;
    };
    // La dimensione cambia il riquadro: si ricomincia il carattere corrente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, size, loader]);

  // Riquadro di riferimento con il carattere corretto, dopo la risposta.
  useEffect(() => {
    const el = refTarget.current;
    if (!outcome || !el) return;
    el.innerHTML = '';
    refWriter.current = HanziWriter.create(el, chars[0], {
      width: 120,
      height: 120,
      padding: 8,
      showOutline: true,
      renderer: 'svg',
      charDataLoader: (c, onLoad, onError) =>
        void loader(c).then((d) => (d ? onLoad(d) : onError?.(new Error(c)))),
    });
  }, [outcome, chars, loader]);

  const undoStroke = () => {
    if (accepted === 0 || outcome) return;
    acceptedStrokes.current = acceptedStrokes.current.slice(0, -1);
    startQuiz(accepted - 1);
    setStatus(t('writing.undone'));
  };

  const clearAll = () => {
    if (outcome) return;
    acceptedStrokes.current = [];
    lastMistakes.current = [];
    startQuiz(0);
    setStatus(t('writing.cleared'));
  };

  const giveUp = () => {
    const c = current.current;
    const all = [...written];
    if (c) {
      strokesByChar.current[index] = [
        ...acceptedStrokes.current,
        ...lastMistakes.current,
      ];
      all.push({ ...c });
    }
    for (const ch of chars.slice(all.length)) all.push(emptyWrittenChar(ch, 0));
    setWritten(all);
    finish(all);
  };

  const showOrder = () => {
    const w = refWriter.current;
    if (!w) return;
    if (reducedMotion()) {
      void w.showCharacter();
      return;
    }
    void w.animateCharacter();
  };

  if (missing) {
    return (
      <div className="writing" role="status">
        <p>{t('writing.noData')}</p>
        <button type="button" className="button button--secondary" onClick={giveUp}>
          {t('writing.giveUp')}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`writing${fullscreen ? ' writing--full' : ''}`}
      data-testid="writing-pad"
    >
      {!outcome && (
        <>
          <p className="muted small">
            {t('writing.charOf', { n: index + 1, total: chars.length })}
            {strokeTotal > 0 &&
              ` · ${t('writing.strokes', { done: accepted, total: strokeTotal })}`}
          </p>
          <div
            ref={target}
            className="writing__area"
            data-testid="writing-area"
            role="img"
            aria-label={t('writing.areaLabel')}
            style={{ width: size, height: size }}
          />
          <div className="toolbar writing__tools">
            <button
              type="button"
              className="button button--secondary"
              onClick={undoStroke}
              disabled={accepted === 0}
            >
              <Undo2 aria-hidden="true" /> {t('writing.undoStroke')}
            </button>
            <button type="button" className="button button--secondary" onClick={clearAll}>
              <Eraser aria-hidden="true" /> {t('writing.clear')}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setFullscreen((f) => !f)}
              aria-pressed={fullscreen}
            >
              {fullscreen ? (
                <Minimize2 aria-hidden="true" />
              ) : (
                <Expand aria-hidden="true" />
              )}{' '}
              {t(fullscreen ? 'writing.halfScreen' : 'writing.fullScreen')}
            </button>
            <button type="button" className="button button--secondary" onClick={giveUp}>
              {t('writing.giveUp')}
            </button>
          </div>
          <p className="writing__status" role="status" aria-live="polite">
            {status}
          </p>
        </>
      )}

      {outcome && (
        <div className="writing__result" data-testid="writing-result">
          <p className="writing__verdict" data-correct={outcome.correct}>
            <strong>{t(outcome.correct ? 'writing.correct' : 'writing.wrong')}</strong>
            {outcome.graphicError && <> · {t('writing.graphicError')}</>}
          </p>
          <ul className="writing__counts">
            {outcome.chars.map((c, i) => (
              <li key={i}>
                <span className="hanzi" lang="zh-Hans">
                  {c.char}
                </span>{' '}
                <span className="pinyin">{pinyinOf.get(c.char) ?? ''}</span>:{' '}
                {t('writing.counts', {
                  order: c.order,
                  direction: c.direction,
                  shape: c.shape,
                  hints: c.hints,
                })}
              </li>
            ))}
          </ul>
          <div className="writing__reference">
            <div
              ref={refTarget}
              className="writing__ref-box"
              role="img"
              aria-label={t('writing.reference', { char: word, pinyin: wordPinyin })}
            />
            <div>
              <p className="hanzi writing__ref-char" lang="zh-Hans">
                {word}
              </p>
              <p className="pinyin">{wordPinyin}</p>
              <button
                type="button"
                className="button button--secondary"
                onClick={showOrder}
              >
                <Play aria-hidden="true" /> {t('writing.showOrder')}
              </button>
            </div>
          </div>
          {outcome.candidates.some((c) => c.length > 0) && (
            <div className="writing__candidates">
              <p>{t('writing.candidates')}</p>
              {outcome.candidates.map((list, i) => (
                <ul key={i} className="writing__candidate-list" aria-label={chars[i]}>
                  {list.map((c) => (
                    <li key={c}>
                      <button
                        type="button"
                        className="button button--secondary writing__candidate"
                        aria-pressed={chosen?.index === i && chosen.char === c}
                        onClick={() => setChosen({ index: i, char: c })}
                      >
                        <span className="hanzi" lang="zh-Hans">
                          {c}
                        </span>{' '}
                        <span className="pinyin">{pinyinOf.get(c) ?? ''}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ))}
              {chosen && (
                <p role="status" data-testid="writing-compare">
                  {compareCandidate(chosen.char, chars[chosen.index])
                    ? t('writing.matches', {
                        char: chosen.char,
                        pinyin: pinyinOf.get(chosen.char) ?? '',
                      })
                    : t('writing.differs', {
                        char: chosen.char,
                        pinyin: pinyinOf.get(chosen.char) ?? '',
                        expected: chars[chosen.index],
                        expectedPinyin: pinyinOf.get(chars[chosen.index]) ?? '',
                      })}
                </p>
              )}
            </div>
          )}
          <p className="muted small" data-testid="writing-time">
            {t('writing.recognitionTime', { ms: outcome.recognitionMs })}
          </p>
        </div>
      )}
    </div>
  );
}
