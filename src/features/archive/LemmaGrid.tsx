// Griglia dell'archivio: carte in 3 righe che scorrono in orizzontale; zoom con cursore, pizzico o Ctrl+rotella.
import { useRef, useState } from 'react';
import type { PointerEvent, WheelEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Star } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { SyntheticVoiceButton } from '../../app/SyntheticVoiceButton';
import {
  cardTint,
  CARD_REM_DEFAULT,
  CARD_REM_MAX,
  CARD_REM_MIN,
  clampCardRem,
  columnCount,
  GRID_ROWS,
  pinchCardRem,
} from '../../core/archiveGrid';
import { meaningList } from '../../core/lemmaText';
import type { LemmaListItem } from '../../data/repository';

interface LemmaGridProps {
  items: LemmaListItem[];
  categoryName: (categoryId: string | null) => string | null;
  selected: Set<string>;
  onToggle: (id: string) => void;
}

export function LemmaGrid({ items, categoryName, selected, onToggle }: LemmaGridProps) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [cardRem, setCardRem] = useState(CARD_REM_DEFAULT);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ startRem: number; startDist: number } | null>(null);

  const dist = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2)
      pinch.current = { startRem: cardRem, startDist: dist() };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current)
      setCardRem(pinchCardRem(pinch.current.startRem, pinch.current.startDist, dist()));
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setCardRem((r) => clampCardRem(r * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
  };

  const cols = columnCount(items.length);

  return (
    <div className="lemma-grid-wrap">
      <p className="lemma-grid-zoom muted small">
        <label>
          <span>{t('archive.grid.zoom')}</span>
          <input
            type="range"
            min={CARD_REM_MIN}
            max={CARD_REM_MAX}
            step={0.5}
            value={cardRem}
            onChange={(e) => setCardRem(Number(e.target.value))}
          />
        </label>{' '}
        · {t('archive.grid.columns', { count: cols })}
      </p>
      <div
        className="lemma-grid"
        role="list"
        aria-label={t('archive.listLabel')}
        style={{ ['--card-w' as string]: `${cardRem}rem` }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={onWheel}
      >
        {items.map((item) => {
          const { lemma } = item;
          const favorite = Boolean(lemma.favorite);
          const isSelected = selected.has(lemma.id);
          const cat = categoryName(lemma.categoryId);
          return (
            <div
              key={lemma.id}
              role="listitem"
              className="vcard"
              data-selected={isSelected}
              style={{ background: cardTint(lemma.id) }}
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
      <p className="muted small">{t('archive.grid.hint', { rows: GRID_ROWS })}</p>
    </div>
  );
}
