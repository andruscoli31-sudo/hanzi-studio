// Griglia dell'archivio: zoom cambia le righe (zoom out = più righe); cursore in basso per scorrere in orizzontale.
import { useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, WheelEvent, UIEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Minus, Plus, Star } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { SyntheticVoiceButton } from '../../app/SyntheticVoiceButton';
import {
  cardRemForRows,
  clampRows,
  columnCount,
  ROWS_DEFAULT,
  ROWS_MAX,
  ROWS_MIN,
  rowsForPinch,
} from '../../core/archiveGrid';
import { learningColor, learningInk } from '../../core/mastery';
import type { Mastery } from '../../core/mastery';
import { meaningList } from '../../core/lemmaText';
import type { LemmaListItem } from '../../data/repository';

interface LemmaGridProps {
  items: LemmaListItem[];
  categoryName: (categoryId: string | null) => string | null;
  selected: Set<string>;
  onToggle: (id: string) => void;
  /** Padronanza di ogni parola: decide il colore della carta. */
  masteryOf: (id: string) => Mastery;
}

export function LemmaGrid({
  items,
  categoryName,
  selected,
  onToggle,
  masteryOf,
}: LemmaGridProps) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [rows, setRows] = useState(ROWS_DEFAULT);
  const [scroll, setScroll] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ startRows: number; startDist: number } | null>(null);

  const dist = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2)
      pinch.current = { startRows: rows, startDist: dist() };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current)
      setRows(rowsForPinch(pinch.current.startRows, pinch.current.startDist, dist()));
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setRows((r) => clampRows(r + (e.deltaY < 0 ? -1 : 1)));
  };

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const max = el.scrollWidth - el.clientWidth;
    setScroll(max > 0 ? el.scrollLeft / max : 0);
  };
  const moveScroll = (value: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = value * (el.scrollWidth - el.clientWidth);
    setScroll(value);
  };

  const cols = useMemo(() => columnCount(items.length, rows), [items.length, rows]);
  const cardRem = cardRemForRows(rows);

  return (
    <div className="lemma-grid-wrap">
      <div className="lemma-grid-zoom muted small">
        <button
          type="button"
          className="icon-button"
          aria-label={t('archive.grid.zoomOut')}
          disabled={rows >= ROWS_MAX}
          onClick={() => setRows((r) => clampRows(r + 1))}
        >
          <Minus aria-hidden="true" size={16} />
        </button>
        <span>{t('archive.grid.rows', { count: rows })}</span>
        <button
          type="button"
          className="icon-button"
          aria-label={t('archive.grid.zoomIn')}
          disabled={rows <= ROWS_MIN}
          onClick={() => setRows((r) => clampRows(r - 1))}
        >
          <Plus aria-hidden="true" size={16} />
        </button>
        <span>· {t('archive.grid.columns', { count: cols })}</span>
      </div>
      <div
        ref={scrollRef}
        className="lemma-grid"
        role="list"
        aria-label={t('archive.listLabel')}
        style={{ ['--card-w' as string]: `${cardRem}rem`, ['--rows' as string]: rows }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={onWheel}
        onScroll={onScroll}
      >
        {items.map((item) => {
          const { lemma } = item;
          const favorite = Boolean(lemma.favorite);
          const isSelected = selected.has(lemma.id);
          const cat = categoryName(lemma.categoryId);
          const mastery = masteryOf(lemma.id);
          const cardClass = `vcard vcard--${mastery.kind}`;
          const background =
            mastery.kind === 'learning' ? learningColor(mastery.ratio) : undefined;
          const ink =
            mastery.kind === 'learning' ? learningInk(mastery.ratio) : undefined;
          return (
            <div
              key={lemma.id}
              role="listitem"
              className={cardClass}
              data-selected={isSelected}
              data-mastery={mastery.kind}
              style={
                background
                  ? ({ background, ['--ink' as string]: ink } as CSSProperties)
                  : undefined
              }
            >
              <input
                type="checkbox"
                className="vcard__check"
                checked={isSelected}
                aria-label={t('archive.grid.select', { zh: lemma.simplified })}
                onChange={() => onToggle(lemma.id)}
              />
              <button
                type="button"
                className="vcard__star"
                aria-pressed={favorite}
                aria-label={favorite ? t('archive.unfavorite') : t('archive.favorite')}
                onClick={() => void repo.setFavorite(lemma.id, !favorite)}
              >
                <Star
                  aria-hidden="true"
                  size={16}
                  fill={favorite ? 'currentColor' : 'none'}
                />
              </button>
              <Link to={`/archivio/lemma/${lemma.id}`} className="vcard__link">
                <span className="vcard__hanzi hanzi" lang="zh-CN">
                  {lemma.simplified}
                </span>
                <span className="vcard__pinyin">
                  <Pinyin text={lemma.pinyin} />
                </span>
                <span className="vcard__meaning">{meaningList(lemma)[0]}</span>
              </Link>
              <span className="vcard__cat">{cat ?? t('archive.grid.noCategory')}</span>
              <span className="vcard__voice">
                <SyntheticVoiceButton text={lemma.simplified} variant="icon" />
              </span>
            </div>
          );
        })}
      </div>
      <input
        type="range"
        className="lemma-grid-scroll"
        min={0}
        max={1}
        step={0.001}
        value={scroll}
        aria-label={t('archive.grid.scroll')}
        onChange={(e) => moveScroll(Number(e.target.value))}
      />
    </div>
  );
}
