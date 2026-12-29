// Griglia dell'archivio: tre righe fisse che scorrono in orizzontale con il cursore; i colori di avanzamento si attivano con «Vedi i progressi».
import { useMemo, useRef, useState } from 'react';
import type { UIEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Star } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { SyntheticVoiceButton } from '../../app/SyntheticVoiceButton';
import { cardRemForRows, columnCount, ROWS_DEFAULT } from '../../core/archiveGrid';
import { learningColor, learningInk } from '../../core/mastery';
import type { Mastery } from '../../core/mastery';
import { meaningList } from '../../core/lemmaText';
import type { LemmaListItem } from '../../data/repository';

interface LemmaGridProps {
  items: LemmaListItem[];
  categoryName: (categoryId: string | null) => string | null;
  selected: Set<string>;
  onToggle: (id: string) => void;
  /** Padronanza di ogni parola: usata solo se «Vedi i progressi» è attivo. */
  masteryOf: (id: string) => Mastery;
  /** Se falso, tutte le carte restano neutre. */
  showProgress: boolean;
}

const ROWS = ROWS_DEFAULT;

export function LemmaGrid({
  items,
  categoryName,
  selected,
  onToggle,
  masteryOf,
  showProgress,
}: LemmaGridProps) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [scroll, setScroll] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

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

  const cols = useMemo(() => columnCount(items.length, ROWS), [items.length]);
  const cardRem = cardRemForRows(ROWS);

  return (
    <div className="lemma-grid-wrap">
      <p className="muted small">{t('archive.grid.columns', { count: cols })}</p>
      <div
        ref={scrollRef}
        className="lemma-grid"
        role="list"
        aria-label={t('archive.listLabel')}
        style={{ ['--card-w' as string]: `${cardRem}rem`, ['--rows' as string]: ROWS }}
        onScroll={onScroll}
      >
        {items.map((item) => {
          const { lemma } = item;
          const favorite = Boolean(lemma.favorite);
          const isSelected = selected.has(lemma.id);
          const cat = categoryName(lemma.categoryId);
          const mastery: Mastery = showProgress ? masteryOf(lemma.id) : { kind: 'none' };
          const background =
            mastery.kind === 'learning' ? learningColor(mastery.ratio) : undefined;
          const ink =
            mastery.kind === 'learning' ? learningInk(mastery.ratio) : undefined;
          return (
            <div
              key={lemma.id}
              role="listitem"
              className={`vcard vcard--${mastery.kind}`}
              data-selected={isSelected}
              data-mastery={mastery.kind}
              style={
                background
                  ? ({ background, ['--ink' as string]: ink } as React.CSSProperties)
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
              {lemma.hskLevel !== null && (
                <span className="vcard__level">HSK {lemma.hskLevel}</span>
              )}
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
                <SyntheticVoiceButton
                  text={lemma.simplified}
                  pinyin={lemma.pinyin}
                  variant="icon"
                />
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
