// Schermata Archivio: ricerca unica, filtri, ordinamento e lista dei lemmi (virtualizzata oltre 200 voci).
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, FolderTree, ArrowDownUp } from 'lucide-react';
import { useRepoQuery } from '../../app/DataContext';
import { DEFAULT_SEARCH } from '../../core/search';
import type { SearchParams, SortDir, SortKey } from '../../core/search';
import { HSK_LEVELS } from '../../core/model';
import type { HskLevel } from '../../core/model';
import { VirtualList } from './VirtualList';
import { LemmaRow, ROW_HEIGHT_REM } from './LemmaRow';
import { categoryLabel, categoryTree } from './labels';

export const VIRTUALIZE_ABOVE = 200;
const SORTS: SortKey[] = ['createdAt', 'updatedAt', 'pinyin', 'simplified'];

function readParams(sp: URLSearchParams): SearchParams {
  const hsk = sp.get('hsk');
  const arch = sp.get('arch');
  const sort = sp.get('sort') as SortKey | null;
  return {
    query: sp.get('q') ?? '',
    categoryId: sp.get('cat') || null,
    tagId: sp.get('tag') || null,
    hskLevel: hsk === 'none' ? 'none' : hsk ? (Number(hsk) as HskLevel) : null,
    archived: arch === 'archived' || arch === 'all' ? arch : 'active',
    sort: sort && SORTS.includes(sort) ? sort : DEFAULT_SEARCH.sort,
    dir:
      sp.get('dir') === 'asc'
        ? 'asc'
        : sp.get('dir') === 'desc'
          ? 'desc'
          : DEFAULT_SEARCH.dir,
  };
}

export function ArchiveListPage() {
  const { t } = useTranslation();
  const [sp, setSp] = useSearchParams();
  const params = useMemo(() => readParams(sp), [sp]);
  const { data: items } = useRepoQuery((r) => r.search(params), [params]);
  const { data: categories = [] } = useRepoQuery((r) => r.listCategories(), []);
  const { data: tags = [] } = useRepoQuery((r) => r.listTags(), []);
  const cats = categories.map((c) => c.category);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(sp);
    if (value) next.set(key, value);
    else next.delete(key);
    setSp(next, { replace: true });
  };

  return (
    <section>
      <div className="page-head">
        <h1>{t('nav.archive')}</h1>
        <div className="toolbar">
          <Link to="/archivio/nuovo" className="button">
            <Plus aria-hidden="true" size={18} /> {t('archive.new')}
          </Link>
          <Link to="/archivio/gestione" className="button button--secondary">
            <FolderTree aria-hidden="true" size={18} /> {t('archive.manage')}
          </Link>
          <Link to="/archivio/import-export" className="button button--secondary">
            <ArrowDownUp aria-hidden="true" size={18} /> {t('archive.importExport')}
          </Link>
        </div>
      </div>

      <div className="card search-panel" role="search">
        <label className="field__label" htmlFor="archive-search">
          {t('archive.search')}
        </label>
        <input
          id="archive-search"
          type="search"
          className="input"
          value={params.query}
          placeholder={t('archive.searchPlaceholder')}
          onChange={(e) => set('q', e.target.value)}
          autoComplete="off"
        />
        <div className="filters">
          <label>
            <span>{t('archive.filterCategory')}</span>
            <select
              className="input"
              value={params.categoryId ?? ''}
              onChange={(e) => set('cat', e.target.value)}
            >
              <option value="">{t('archive.any')}</option>
              {categoryTree(categories).map(({ category }) => (
                <option key={category.id} value={category.id}>
                  {categoryLabel(cats, category.id)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t('archive.filterTag')}</span>
            <select
              className="input"
              value={params.tagId ?? ''}
              onChange={(e) => set('tag', e.target.value)}
            >
              <option value="">{t('archive.any')}</option>
              {tags.map(({ tag }) => (
                <option key={tag.id} value={tag.id}>
                  {tag.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t('archive.filterHsk')}</span>
            <select
              className="input"
              value={params.hskLevel === null ? '' : String(params.hskLevel)}
              onChange={(e) => set('hsk', e.target.value)}
            >
              <option value="">{t('archive.any')}</option>
              {HSK_LEVELS.map((l) => (
                <option key={l} value={l}>
                  HSK {l}
                </option>
              ))}
              <option value="none">{t('archive.noHsk')}</option>
            </select>
          </label>
          <label>
            <span>{t('archive.filterArchived')}</span>
            <select
              className="input"
              value={params.archived}
              onChange={(e) =>
                set('arch', e.target.value === 'active' ? '' : e.target.value)
              }
            >
              <option value="active">{t('archive.showActive')}</option>
              <option value="archived">{t('archive.showArchived')}</option>
              <option value="all">{t('archive.showAll')}</option>
            </select>
          </label>
          <label>
            <span>{t('archive.sortBy')}</span>
            <select
              className="input"
              value={params.sort}
              onChange={(e) => set('sort', e.target.value)}
            >
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`archive.sort.${s}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t('archive.direction')}</span>
            <select
              className="input"
              value={params.dir}
              onChange={(e) => set('dir', e.target.value as SortDir)}
            >
              <option value="asc">{t('archive.asc')}</option>
              <option value="desc">{t('archive.desc')}</option>
            </select>
          </label>
        </div>
      </div>

      <p className="muted" role="status" aria-live="polite">
        {items === undefined
          ? t('common.loading')
          : t('archive.count', { count: items.length })}
      </p>

      {items && items.length === 0 && (
        <div className="card empty">
          <p>{params.query ? t('archive.noResults') : t('archive.empty')}</p>
        </div>
      )}

      {items && items.length > VIRTUALIZE_ABOVE && (
        <VirtualList
          items={items}
          rowHeightRem={ROW_HEIGHT_REM}
          getKey={(i) => i.lemma.id}
          renderRow={(i) => <LemmaRow item={i} />}
          label={t('archive.listLabel')}
        />
      )}
      {items && items.length > 0 && items.length <= VIRTUALIZE_ABOVE && (
        <ul className="lemma-list" aria-label={t('archive.listLabel')}>
          {items.map((i) => (
            <li key={i.lemma.id} style={{ height: `${ROW_HEIGHT_REM}rem` }}>
              <LemmaRow item={i} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
