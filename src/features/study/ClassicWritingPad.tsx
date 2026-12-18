// Pad «classico» per la scrittura a mano: si disegna con il dito o il mouse, poi «Controlla» confronta i tratti con i caratteri dell'archivio.
import { Eraser, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { classicRank, classicVerdict } from '../../core/classicRecognizer';
import type { ClassicRank } from '../../core/classicRecognizer';
import { charsToWrite, emptyWrittenChar } from '../../core/handwriting';
import type {
  CharStrokes,
  Point,
  WritingOutcome,
  WrittenChar,
} from '../../core/handwriting';
import { loadPool, loadStrokes } from '../../app/strokeData';
import type { StrokeLoader } from '../../app/strokeData';
import { POOL_LIMIT } from './WritingPad';

interface Props {
  word: string;
  wordPinyin: string;
  poolChars: readonly string[];
  onDone: (outcome: WritingOutcome) => void;
  loader?: StrokeLoader;
  size?: number;
}

type Verdict = 'ok' | 'inc' | 'no' | 'na';

export function ClassicWritingPad({
  word,
  wordPinyin,
  poolChars,
  onDone,
  loader = loadStrokes,
  size = 260,
}: Props) {
  const { t } = useTranslation();
  const chars = useState(() => charsToWrite(word))[0];
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<
    { ch: string; rank: ClassicRank; verdict: Verdict }[]
  >([]);
  const [pool, setPool] = useState<CharStrokes[]>([]);
  const [hasInk, setHasInk] = useState(false);
  const [finalOutcome, setFinalOutcome] = useState<WritingOutcome | null>(null);

  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const drawing = useRef(false);
  const doneRef = useRef(false);

  // Caratteri dell'archivio per i candidati, in sottofondo.
  useEffect(() => {
    let alive = true;
    const list = [...new Set([...chars, ...poolChars])].slice(0, POOL_LIMIT);
    void loadPool(list, loader).then((p) => {
      if (alive) setPool(p);
    });
    return () => {
      alive = false;
    };
  }, [chars, poolChars, loader]);

  const redraw = () => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = getComputedStyle(c).color || '#222';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokes.current) {
      if (s.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(s[0].x, s[0].y);
      for (const p of s.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  };

  const local = (e: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * e.currentTarget.width,
      y: ((e.clientY - r.top) / r.height) * e.currentTarget.height,
    };
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (doneRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    strokes.current = [...strokes.current, [local(e)]];
    setHasInk(true);
    redraw();
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const cur = strokes.current[strokes.current.length - 1];
    if (!cur) return;
    cur.push(local(e));
    redraw();
  };
  const onUp = () => {
    drawing.current = false;
  };

  const clear = () => {
    strokes.current = [];
    setHasInk(false);
    redraw();
  };
  const undo = () => {
    strokes.current = strokes.current.slice(0, -1);
    setHasInk(strokes.current.length > 0);
    redraw();
  };

  const check = () => {
    if (doneRef.current || strokes.current.length === 0) return;
    const ch = chars[index];
    const rank = classicRank(strokes.current, pool, ch);
    const hasModel = pool.some((p) => p.char === ch);
    const verdict: Verdict = hasModel ? classicVerdict(rank) : 'na';
    const next = [...results, { ch, rank, verdict }];
    setResults(next);
    strokes.current = [];
    setHasInk(false);
    redraw();
    if (index + 1 < chars.length) {
      setIndex(index + 1);
      return;
    }
    doneRef.current = true;
    const written: WrittenChar[] = next.map((r) => ({
      ...emptyWrittenChar(r.ch, 0),
      completed: true,
      shape: r.verdict === 'no' ? 1 : 0,
    }));
    const outcome: WritingOutcome = {
      chars: written,
      correct: next.every((r) => r.verdict === 'ok'),
      graphicError: false,
      candidates: next.map((r) => r.rank.ranked.slice(0, 3).map((c) => c.char)),
      recognitionMs: 0,
    };
    setFinalOutcome(outcome);
    onDone(outcome);
  };

  useEffect(() => {
    redraw();
    // Il disegno iniziale è vuoto: serve solo a pulire il canvas al montaggio.
  }, []);

  return (
    <div className="writing writing--classic">
      <p className="writing__status" aria-live="polite">
        {t('writing.classic.charOf', { n: index + 1, total: chars.length })}
      </p>
      <canvas
        ref={canvas}
        width={size}
        height={size}
        className="writing__canvas"
        aria-label={t('writing.areaLabel')}
        style={{
          width: size,
          height: size,
          touchAction: 'none',
          border: '1px dashed var(--muted, #999)',
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onUp}
      />
      {!finalOutcome && (
        <div className="writing__tools">
          <button type="button" className="button button--secondary" onClick={undo}>
            <Undo2 size={16} aria-hidden="true" /> {t('writing.undoStroke')}
          </button>
          <button type="button" className="button button--secondary" onClick={clear}>
            <Eraser size={16} aria-hidden="true" /> {t('writing.clear')}
          </button>
          <button type="button" className="button" onClick={check} disabled={!hasInk}>
            {t('writing.classic.check')}
          </button>
        </div>
      )}
      {results.length > 0 && (
        <div className="writing__result" role="status">
          {results.map((r, i) => (
            <p key={i}>
              <span lang="zh-CN" style={{ fontSize: 28 }}>
                {r.ch}
              </span>{' '}
              {t(`writing.classic.verdict.${r.verdict}`)}
              {r.verdict !== 'ok' && r.rank.ranked.length > 0 && (
                <>
                  {' · '}
                  {t('writing.classic.read')}:{' '}
                  <span lang="zh-CN">
                    {r.rank.ranked
                      .slice(0, 3)
                      .map((c) => c.char)
                      .join(' ')}
                  </span>
                </>
              )}
            </p>
          ))}
          {finalOutcome && (
            <p>
              <strong>
                {finalOutcome.correct ? t('writing.correct') : t('writing.wrong')}
              </strong>{' '}
              {t('writing.reference', { char: word, pinyin: wordPinyin })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
