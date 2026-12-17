// Cartella «Senza livello HSK»: parole complete ma senza livello (nomi propri, parole fuori lista).
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { DEFAULT_SEARCH } from '../../core/search';
import { listWithoutLevel } from '../../core/drafts';
import { meaningText } from '../../core/lemmaText';

export function NoLevelPage() {
  const { t } = useTranslation();
  const { data: items } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, archived: 'active' }),
    [],
  );
  const list = useMemo(
    () => listWithoutLevel((items ?? []).map((i) => i.lemma)),
    [items],
  );
  return (
    <section>
      <h1>{t('noLevel.title')}</h1>
      <p>{t('noLevel.intro')}</p>
      {items && list.length === 0 && <p role="status">{t('noLevel.empty')}</p>}
      <ul className="plain-list" data-testid="no-level-list">
        {list.map((l) => (
          <li key={l.id}>
            <Link to={`/archivio/lemma/${l.id}`}>
              <span lang="zh">{l.simplified}</span>
            </Link>{' '}
            <span className="muted">{l.pinyin}</span> {meaningText(l)}
          </li>
        ))}
      </ul>
    </section>
  );
}
