// Catalogo → Grammatica, Errori tipici, Dialoghi e Testi: elenchi a pagine.
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { CatalogStatus } from '../../app/CatalogStatus';
import { useData, useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { useCatalogQuery } from '../../app/useCatalog';
import type { CatalogLevel } from '../../core/catalogo';
import { isGrammarActive, tr } from '../../core/grammar';
import { splitTitle } from '../../core/grammarView';
import { ErrorTag } from '../grammar/ErrorTags';
import { SentencePair } from '../grammar/SentencePair';
import { StateBadge } from '../grammar/StateBadge';
import { catalogSearch } from './catalogView';
import { PagedList, VerifyTag } from './parts';

interface ListProps {
  level: CatalogLevel;
  query: string;
}

export function CatalogGrammarList({ level, query }: ListProps) {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const cards = useCatalogQuery((c) => c.load('grammatica', level), [level]);
  const { data: study } = useRepoQuery(
    async (r) => ({
      states: new Map((await r.listGrammarStates()).map((s) => [s.structureId, s])),
      choices: await r.grammarChoices(),
    }),
    [],
  );
  const search = useMemo(() => catalogSearch(cards.data ?? []), [cards.data]);
  if (!cards.data || !study) return <CatalogStatus query={cards} />;
  return (
    <>
      <p className="muted">{t('catalog.grammarHint')}</p>
      <PagedList
        key={query}
        items={search(query)}
        label={t('catalog.type.grammatica')}
        className="catalog-rows"
        render={(c) => {
          const { head, gloss } = splitTitle(tr(c.title, i18n.language));
          const state = study.states.get(c.id);
          const active = isGrammarActive(c.id, study.choices);
          return (
            <div className="catalog-row">
              <Link to={`/archivio/grammatica/${c.id}`} className="catalog-row__link">
                <span className="catalog-row__title">{head}</span>
                {gloss && <span className="catalog-row__sub">{gloss}</span>}
                <VerifyTag source={c.source} />
              </Link>
              {state ? (
                <StateBadge state={state} />
              ) : (
                <button
                  type="button"
                  className="button button--secondary catalog-row__action"
                  aria-label={`${t(active ? 'grammar.study.remove' : 'grammar.study.add')}: ${head}`}
                  onClick={() => void repo.setGrammarActive([c.id], !active)}
                >
                  {t(active ? 'grammar.study.remove' : 'grammar.study.add')}
                </button>
              )}
            </div>
          );
        }}
      />
    </>
  );
}

export function CatalogMistakes({ level, query }: ListProps) {
  const { t, i18n } = useTranslation();
  const mistakes = useCatalogQuery((c) => c.load('errori', level), [level]);
  const search = useMemo(() => catalogSearch(mistakes.data ?? []), [mistakes.data]);
  if (!mistakes.data) return <CatalogStatus query={mistakes} />;
  return (
    <PagedList
      key={query}
      items={search(query)}
      label={t('catalog.type.errori')}
      className="catalog-mistakes"
      render={(m) => (
        <article className="catalog-mistake">
          <p className="catalog-mistake__head">
            <ErrorTag category={m.errorCategory} /> <VerifyTag source={m.source} />
          </p>
          <SentencePair pair={m} labels />
          <p className="catalog-mistake__why">{tr(m.why, i18n.language)}</p>
          {m.grammarId && (
            <Link to={`/archivio/grammatica/${m.grammarId}`}>
              {t('catalog.openGrammar')}
            </Link>
          )}
        </article>
      )}
    />
  );
}

export function CatalogReadings({
  level,
  query,
  type,
}: ListProps & { type: 'dialoghi' | 'testi' }) {
  const { t, i18n } = useTranslation();
  const items = useCatalogQuery((c) => c.load(type, level), [type, level]);
  const search = useMemo(() => catalogSearch(items.data ?? []), [items.data]);
  if (!items.data) return <CatalogStatus query={items} />;
  return (
    <PagedList
      key={query}
      items={search(query)}
      label={t(`catalog.type.${type}`)}
      className="catalog-rows"
      render={(d) => (
        <div className="catalog-row">
          <Link
            to={`/archivio/catalogo/${type}/${level}/${d.id}`}
            className="catalog-row__link"
          >
            <span className="catalog-row__title" lang="zh-CN">
              {d.title.zh}
            </span>
            <Pinyin text={d.title.pinyin} />
            <span className="catalog-row__sub">
              {(i18n.language.startsWith('en') && d.title.en) || d.title.it}
            </span>
            <VerifyTag source={d.source} />
          </Link>
          <ChevronRight aria-hidden="true" size={18} />
        </div>
      )}
    />
  );
}
