// Schermata Archivio: ricerca unica, filtri, ordinamento e lista dei lemmi (virtualizzata oltre 200 voci).
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  FolderTree,
  ArrowDownUp,
  BookOpen,
  Grid3x3,
  ClipboardList,
} from 'lucide-react';
import { useRepoQuery } from '../../app/DataContext';
import { DEFAULT_SEARCH } from '../../core/search';
import type { SearchParams, SortDir, SortKey } from '../../core/search';
import { HSK_LEVELS } from '../../core/model';
import { copyText } from '../../app/clipboard';
import { averageHskLevel, fillPrompt, selectionText } from '../../core/drafts';
import type { HskLevel } from '../../core/model';
import { LemmaGrid } from './LemmaGrid';
import { masteryOf } from '../../core/mastery';
import type { Mastery } from '../../core/mastery';
import type { SrsState } from '../../core/model';
import { categoryLabel, categoryTree } from './labels';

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
    hskState:
      sp.get('lista') === 'in'
        ? 'in lista'
        : sp.get('lista') === 'out'
          ? 'fuori lista'
          : null,
    favoriteOnly: sp.get('pref') === '1',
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
  // Stati di memoria di tutte le competenze, per il colore di padronanza delle carte.
  const { data: study } = useRepoQuery((r) => r.loadStudyData(), []);
  const masteryById = useMemo(() => {
    const byLemma = new Map<string, SrsState[]>();
    for (const s of study?.states ?? []) {
      const list = byLemma.get(s.lemmaId) ?? [];
      list.push(s);
      byLemma.set(s.lemmaId, list);
    }
    return (id: string): Mastery => masteryOf(byLemma.get(id) ?? []);
  }, [study]);
  const { data: tags = [] } = useRepoQuery((r) => r.listTags(), []);
  const cats = categories.map((c) => c.category);
  const activeFilters = [
    params.categoryId,
    params.tagId,
    params.hskLevel,
    params.hskState,
    params.archived !== 'active' ? params.archived : null,
    params.sort !== DEFAULT_SEARCH.sort || params.dir !== DEFAULT_SEARCH.dir
      ? 'sort'
      : null,
  ].filter((x) => x !== null).length;
  // Il pannello parte aperto se ci sono filtri attivi; poi lo apre e chiude solo l'utente.
  const [filtersOpenAtStart] = useState(activeFilters > 0);

  // Selezione di parole da copiare (testo semplice o prompt di impaginazione).
  const [selecting, setSelecting] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [copyMsg, setCopyMsg] = useState('');
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const chosen = (items ?? [])
    .filter((i) => selected.has(i.lemma.id))
    .map((i) => i.lemma);
  const copyChosen = async (kind: 'words' | 'layout') => {
    if (!chosen.length) {
      setCopyMsg(t('archive.pickFirst'));
      return;
    }
    const text =
      kind === 'words'
        ? selectionText(chosen)
        : fillPrompt(
            t('layoutPrompt.defaultText'),
            chosen,
            averageHskLevel(chosen) ?? '',
          );
    setCopyMsg((await copyText(text)) ? t('archive.copied') : t('archive.copyFailed'));
  };
  const categoryName = (id: string | null) =>
    id ? (categories.find((c) => c.category.id === id)?.category.name ?? null) : null;
  // Toccare una carta seleziona anche la parola per la copia.
  const toggleCard = (id: string) => {
    setSelecting(true);
    toggle(id);
  };

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(sp);
    if (value) next.set(key, value);
    else next.delete(key);
    setSp(next, { replace: true });
  };

  return (
    <section>
      <div className="page-head">
        <h1 className="sr-only">{t('nav.archive')}</h1>
        <div className="archive-actions">
          <Link to="/archivio/nuovo" className="button">
            <Plus aria-hidden="true" size={18} /> {t('archive.new')}
          </Link>
          <Link to="/archivio/aggiungi" className="button button--secondary button--dict">
            {t('archive.linkAdd')}
          </Link>
          <Link to="/archivio/leggi" className="button button--secondary button--dict">
            {t('archive.linkRead')}
          </Link>
          <Link to="/archivio/completa" className="button button--secondary">
            ★ {t('complete.title')}
          </Link>
          <Link to="/archivio/bozze" className="button button--secondary button--drafts">
            <ClipboardList aria-hidden="true" size={18} /> {t('archive.drafts')}
          </Link>
        </div>
        <div className="archive-tools" aria-label={t('archive.toolsLabel')}>
          <Link to="/archivio/hsk" className="button button--secondary button--train">
            <Grid3x3 aria-hidden="true" size={18} /> {t('archive.hskGrid')}
          </Link>
          <Link
            to="/archivio/grammatica"
            className="button button--secondary button--stats"
          >
            <BookOpen aria-hidden="true" size={18} /> {t('grammar.title')}
          </Link>
          <Link
            to="/archivio/senza-livello"
            className="button button--secondary button--drafts"
          >
            {t('noLevel.link')}
          </Link>
          <Link
            to="/archivio/gestione"
            className="button button--secondary button--settings"
          >
            <FolderTree aria-hidden="true" size={18} /> {t('archive.manage')}
          </Link>
          <Link
            to="/archivio/import-export"
            className="button button--secondary button--settings"
          >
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
        <details className="filters-box" open={filtersOpenAtStart || undefined}>
          <summary>
            {t('archive.filters')}
            {activeFilters > 0 &&
              ` (${t('archive.activeFilters', { count: activeFilters })})`}
          </summary>
          <div className="filters">
            <div className="filter">
              <label htmlFor="filter-category">{t('archive.filterCategory')}</label>
              <select
                id="filter-category"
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
            </div>
            <div className="filter">
              <label htmlFor="filter-tag">{t('archive.filterTag')}</label>
              <select
                id="filter-tag"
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
            </div>
            <div className="filter">
              <label htmlFor="filter-hsk">{t('archive.filterHsk')}</label>
              <select
                id="filter-hsk"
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
            </div>
            <div className="filter">
              <label htmlFor="filter-list">{t('archive.filterList')}</label>
              <select
                id="filter-list"
                className="input"
                value={sp.get('lista') ?? ''}
                onChange={(e) => set('lista', e.target.value)}
              >
                <option value="">{t('archive.any')}</option>
                <option value="in">{t('hsk.state.inList')}</option>
                <option value="out">{t('hsk.state.outOfList')}</option>
              </select>
            </div>
            <div className="filter">
              <label htmlFor="filter-archived">{t('archive.filterArchived')}</label>
              <select
                id="filter-archived"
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
            </div>
            <div className="filter">
              <label htmlFor="filter-sort">{t('archive.sortBy')}</label>
              <select
                id="filter-sort"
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
            </div>
            <div className="filter">
              <label htmlFor="filter-dir">{t('archive.direction')}</label>
              <select
                id="filter-dir"
                className="input"
                value={params.dir}
                onChange={(e) => set('dir', e.target.value as SortDir)}
              >
                <option value="asc">{t('archive.asc')}</option>
                <option value="desc">{t('archive.desc')}</option>
              </select>
            </div>
          </div>
        </details>
      </div>

      <p className="muted" role="status" aria-live="polite">
        {items === undefined
          ? t('common.loading')
          : t('archive.count', { count: items.length })}
        {items !== undefined &&
          ` · ${t('archive.hskCount', { count: items.filter((i) => i.lemma.hskLevel !== null).length })}`}
      </p>

      <div className="toolbar archive-filters" aria-label={t('archive.selectMode')}>
        <button
          type="button"
          className="button button--secondary"
          aria-pressed={params.favoriteOnly ?? false}
          onClick={() => set('pref', params.favoriteOnly ? '' : '1')}
        >
          {t('archive.favoritesOnly')}
        </button>
        <button
          type="button"
          className="button button--secondary button--stats"
          aria-pressed={showProgress}
          onClick={() => setShowProgress((v) => !v)}
        >
          {t('archive.seeProgress')}
        </button>
        <button
          type="button"
          className="button button--secondary"
          aria-pressed={selecting}
          onClick={() => {
            setSelecting((v) => !v);
            setCopyMsg('');
          }}
        >
          {selecting ? t('archive.selectDone') : t('archive.selectMode')}
        </button>
        {selecting && (
          <>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setSelected(new Set((items ?? []).map((i) => i.lemma.id)))}
            >
              {t('archive.selectAll')}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => void copyChosen('words')}
            >
              {t('archive.copySelected')}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => void copyChosen('layout')}
            >
              {t('archive.copyLayoutPrompt')}
            </button>
            <span className="muted" role="status">
              {t('archive.selectedCount', { count: selected.size })}
              {copyMsg && ` — ${copyMsg}`}
            </span>
          </>
        )}
      </div>

      {items && items.length === 0 && (
        <div className="card empty">
          <p>{params.query ? t('archive.noResults') : t('archive.empty')}</p>
        </div>
      )}

      {items && items.length > 0 && (
        <LemmaGrid
          items={items}
          categoryName={categoryName}
          selected={selected}
          onToggle={toggleCard}
          masteryOf={masteryById}
          showProgress={showProgress}
        />
      )}
    </section>
  );
}
