// Voce della lista dell'archivio: caratteri, pinyin, primo significato, livello HSK e tag.
import { meaningList } from '../../core/lemmaText';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pinyin } from '../../app/Pinyin';
import type { LemmaListItem } from '../../data/repository';

export const ROW_HEIGHT_REM = 5.25;

export function LemmaRow({ item }: { item: LemmaListItem }) {
  const { t } = useTranslation();
  const { lemma, tags } = item;
  return (
    <Link to={`/archivio/lemma/${lemma.id}`} className="lemma-row">
      <span className="lemma-row__hanzi hanzi" lang="zh-CN">
        {lemma.simplified}
      </span>
      <span className="lemma-row__main">
        <span className="lemma-row__line">
          <Pinyin text={lemma.pinyin} />
          {lemma.hskLevel && <span className="badge">HSK {lemma.hskLevel}</span>}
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
  );
}
