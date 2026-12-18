// Pad «classico» per la scrittura a mano: si disegna con il dito o il mouse; «Controlla» confronta i tratti con l'archivio.
// Frecce ai lati per passare da un carattere all'altro; «Era giusto» dà per buono un carattere; «Conferma» chiude l'esercizio.
import { ChevronLeft, ChevronRight, Eraser, Undo2 } from 'lucide-react';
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

interface CharResult {
  verdict: Verdict;
  rank: ClassicRank | null;
  /** Dato per buono dallo studente con «Era giusto». */
  accepted: boolean;
  /** Tratti disegnati, copiati com'erano al controllo (per il confronto visivo). */
  drawn: Point[][];
}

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
  const [results, setResults] = useState<(CharResult | undefined)[]>(() =>
    chars.map(() => undefined),
  );
  const [pool, setPool] = useState<CharStrokes[]>([]);
  const [hasInk, setHasInk] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const canvas = useRef<HTMLCanvasElement>(null);
  /** Tratti di ogni carattere: restano quando si cambia carattere con le frecce. */
  const strokesByChar = useRef<Point[][][]>(chars.map(() => []));
  const drawing = useRef(false);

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

  const redraw = (i: number) => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = getComputedStyle(c).color || '#222';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokesByChar.current[i] ?? []) {
      if (s.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(s[0].x, s[0].y);
      for (const p of s.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  };

  const goTo = (i: number) => {
    if (i < 0 || i >= chars.length) return;
    setIndex(i);
    setHasInk(strokesByChar.current[i].length > 0);
    redraw(i);
  };

  const local = (e: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * e.currentTarget.width,
      y: ((e.clientY - r.top) / r.height) * e.currentTarget.height,
    };
  };

  const current = () => strokesByChar.current[index];

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (confirmed) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    strokesByChar.current[index] = [...current(), [local(e)]];
    setHasInk(true);
    redraw(index);
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const cur = current()[current().length - 1];
    if (!cur) return;
    cur.push(local(e));
    redraw(index);
  };
  const onUp = () => {
    drawing.current = false;
  };

  const clear = () => {
    strokesByChar.current[index] = [];
    setHasInk(false);
    redraw(index);
  };
  const undo = () => {
    strokesByChar.current[index] = current().slice(0, -1);
    setHasInk(current().length > 0);
    redraw(index);
  };

  const check = () => {
    if (confirmed || current().length === 0) return;
    const ch = chars[index];
    const rank = classicRank(current(), pool, ch);
    const hasModel = pool.some((p) => p.char === ch);
    const verdict: Verdict = hasModel ? classicVerdict(rank) : 'na';
    setResults((prev) =>
      prev.map((r, i) =>
        i === index
          ? { verdict, rank, accepted: false, drawn: current().map((st) => st.slice()) }
          : r,
      ),
    );
    // Dopo il controllo si passa al carattere successivo, se c'è.
    if (index + 1 < chars.length) goTo(index + 1);
  };

  const accept = () => {
    setResults((prev) =>
      prev.map((r, i) => (i === index && r ? { ...r, accepted: true } : r)),
    );
  };

  const allChecked = results.every((r) => r !== undefined);

  const confirm = () => {
    if (confirmed || !allChecked) return;
    setConfirmed(true);
    const written: WrittenChar[] = chars.map((ch, i) => {
      const r = results[i] as CharResult;
      const ok = r.accepted || r.verdict === 'ok';
      return {
        ...emptyWrittenChar(ch, 0),
        completed: true,
        shape: ok ? 0 : 1,
      };
    });
    const outcome: WritingOutcome = {
      chars: written,
      correct: results.every((r) => r && (r.accepted || r.verdict === 'ok')),
      graphicError: false,
      candidates: results.map(
        (r) => r?.rank?.ranked.slice(0, 3).map((c) => c.char) ?? [],
      ),
      recognitionMs: 0,
    };
    onDone(outcome);
  };

  useEffect(() => {
    redraw(0);
    // Il disegno iniziale è vuoto: serve solo a pulire il canvas al montaggio.
  }, []);

  const cur = results[index];

  return (
    <div className="writing writing--classic">
      <p className="writing__status" aria-live="polite">
        {t('writing.classic.charOf', { n: index + 1, total: chars.length })}
      </p>
      <div className="writing__stage">
        <button
          type="button"
          className="writing__arrow"
          aria-label={t('writing.classic.prev')}
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
        >
          <ChevronLeft aria-hidden="true" size={28} />
        </button>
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
        <button
          type="button"
          className="writing__arrow"
          aria-label={t('writing.classic.next')}
          onClick={() => goTo(index + 1)}
          disabled={index + 1 >= chars.length}
        >
          <ChevronRight aria-hidden="true" size={28} />
        </button>
      </div>

      {!confirmed && (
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

      {cur && !confirmed && cur.verdict !== 'ok' && !cur.accepted && (
        <div className="writing__tools">
          <button type="button" className="button button--secondary" onClick={accept}>
            {t('writing.classic.accept')}
          </button>
        </div>
      )}

      {results.some((r) => r !== undefined) && (
        <div
          className={`writing__compare${chars.length === 1 ? ' writing__compare--single' : ''}`}
          role="status"
          aria-label={t('writing.classic.compareLabel')}
        >
          {results.map((r, i) => {
            if (!r) return null;
            const good = r.accepted || r.verdict === 'ok';
            const bad = !good && (r.verdict === 'inc' || r.verdict === 'no');
            const tone = good ? 'good' : bad ? 'bad' : 'neutral';
            return (
              <div key={i} className="writing__pair" data-tone={tone}>
                <svg
                  className="writing__mine"
                  viewBox={`0 0 ${size} ${size}`}
                  role="img"
                  aria-label={t('writing.classic.mine')}
                >
                  {r.drawn.map((stroke, k) => (
                    <polyline
                      key={k}
                      points={stroke.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={size / 22}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </svg>
                <span className="writing__digital hanzi" lang="zh-CN">
                  {chars[i]}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {allChecked && !confirmed && (
        <div className="writing__tools">
          <button type="button" className="button" onClick={confirm}>
            {t('writing.classic.confirm')}
          </button>
        </div>
      )}

      {confirmed && (
        <p>
          <strong>
            {results.every((r) => r && (r.accepted || r.verdict === 'ok'))
              ? t('writing.correct')
              : t('writing.wrong')}
          </strong>{' '}
          {t('writing.reference', { char: word, pinyin: wordPinyin })}
        </p>
      )}
    </div>
  );
}
