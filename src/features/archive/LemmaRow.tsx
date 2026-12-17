// Voce della lista dell'archivio: caratteri, pinyin, primo significato, livello HSK, tag, preferito e icona audio.
import { meaningList } from '../../core/lemmaText';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Star, Volume2 } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import type { LemmaListItem } from '../../data/repository';

export const ROW_HEIGHT_REM = 5.25;

export function LemmaRow({
  item,
  hasAudio = false,
  showFavorite = false,
}: {
  item: LemmaListItem;
  hasAudio?: boolean;
  /** La stella compare fuori dalla modalità di selezione: lì un clic seleziona la voce. */
  showFavorite?: boolean;
}) {
  const { t } = useTranslation();
  const { repo } = useData();
  const { lemma, tags } = item;
  const favorite = Boolean(lemma.favorite);
  return (
    <div className="lemma-row-wrap">
      <Link to={`/archivio/lemma/${lemma.id}`} className="lemma-row">
        <span className="lemma-row__hanzi hanzi" lang="zh-CN">
          {lemma.simplified}
        </span>
        <span className="lemma-row__main">
          <span className="lemma-row__line">
            <Pinyin text={lemma.pinyin} />
            {lemma.hskLevel && <span className="badge">HSK {lemma.hskLevel}</span>}
            {hasAudio && (
              <span className="badge badge--muted" title={t('archive.hasAudio')}>
                <Volume2 aria-hidden="true" size={14} />
                <span className="visually-hidden">{t('archive.hasAudio')}</span>
              </span>
            )}
            {lemma.hskState === 'fuori lista' && (
              <span className="badge badge--muted">{t('archive.outOfList')}</span>
            )}
            {lemma.archived && (
              <span className="badge badge--muted">{t('archive.archived')}</span>
            )}
          </span>
          <span className="lemma-row__meaning">{meaningList(lemma)[0]}</span>
          {tags.length > 0 && (
            <span className="lemma-row__tags">
              {tags.map((tag) => (
                <span key={tag.id} className="tag">
                  #{tag.name}
                </span>
              ))}
            </span>
          )}
        </span>
      </Link>
      {showFavorite && (
        <button
          type="button"
          className="icon-button lemma-row__star"
          aria-pressed={favorite}
          aria-label={favorite ? t('archive.unfavorite') : t('archive.favorite')}
          onClick={() => void repo.setFavorite(lemma.id, !favorite)}
        >
          <Star aria-hidden="true" size={18} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      )}
    </div>
  );
}
