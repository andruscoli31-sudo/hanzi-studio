// Catalogo → Parole: elenco virtualizzato, segno «in archivio», selezione multipla e «Aggiungi tutto il livello».
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CatalogStatus } from '../../app/CatalogStatus';
import { useData, useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { useCatalogQuery } from '../../app/useCatalog';
import { useStudySettings } from '../../app/useStudySettings';
import type { CatalogLemma, CatalogLevel } from '../../core/catalogo';
import { ArchiveWords } from '../../core/catalogoArchivio';
import { DEFAULT_SEARCH } from '../../core/search';
import type { CatalogAddSummary } from '../../data/repository';
import { VirtualList } from '../archive/VirtualList';
import { catalogSearch } from './catalogView';
import { SelectionBar, VerifyTag } from './parts';
import { useSelection } from './useSelection';

export function CatalogWords({ level, query }: { level: CatalogLevel; query: string }) {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const { settings } = useStudySettings();
  const words = useCatalogQuery((c) => c.load('lemmi', level), [level]);
  const { data: archive } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, archived: 'all' }),
    [],
  );
  const known = useMemo(
    () => archive && new ArchiveWords(archive.map((i) => i.lemma)),
    [archive],
  );
  const search = useMemo(() => catalogSearch(words.data ?? []), [words.data]);
  const shown = useMemo(() => search(query), [search, query]);
  const selection = useSelection();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CatalogAddSummary | 'failed' | null>(null);

  if (!words.data || !known) return <CatalogStatus query={words} />;
  const fresh = words.data.filter((w) => !known.find(w));
  // Una parola aggiunta altrove (per esempio con la sincronizzazione) esce dalla selezione.
  const chosen = fresh.filter((w) => selection.ids.has(w.id));

  const add = async (items: CatalogLemma[]) => {
    setBusy(true);
    setResult(null);
    try {
      setResult(await repo.addCatalogWords(items));
      selection.clear();
      setConfirming(false);
    } catch {
      setResult('failed');
    } finally {
      setBusy(false);
    }
  };
  const meaning = (w: CatalogLemma) =>
    (i18n.language.startsWith('en') && w.meaningsEn?.length
      ? w.meaningsEn
      : w.meaningsIt
    ).join('; ');

  return (
    <>
      <div className="catalog-lead">
        <p className="catalog-lead__count">
          <b>{words.data.length}</b>{' '}
          {t('catalog.inLevel', { count: words.data.length, fresh: fresh.length })}
        </p>
        {fresh.length > 0 && !confirming && (
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => {
              setResult(null);
              setConfirming(true);
            }}
          >
            {t('catalog.addLevel')}
          </button>
        )}
      </div>

      {confirming && (
        <div className="catalog-confirm" role="group" aria-labelledby="catalog-confirm">
          <h2 id="catalog-confirm">
            {t('catalog.confirmTitle', { count: fresh.length })}
          </h2>
          <p>
            {t('catalog.confirmText', { count: settings?.newCardsPerDay ?? 0 })}{' '}
            <Link to="/impostazioni">{t('catalog.confirmLimit')}</Link>
          </p>
          <div className="toolbar">
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => void add(fresh)}
            >
              {t(busy ? 'catalog.adding' : 'catalog.confirmAdd', { count: fresh.length })}
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              {t('catalog.cancel')}
            </button>
          </div>
        </div>
      )}

      <div role="status" data-testid="catalog-result">
        {result === 'failed' && <p className="status--error">{t('catalog.failed')}</p>}
        {result && result !== 'failed' && (
          <p className="status--ok">
            {t('catalog.added', { count: result.added })}
            {result.examples > 0 &&
              ` ${t('catalog.addedExamples', { count: result.examples })}`}
            {result.archived > 0 &&
              ` ${t('catalog.skippedArchived', { count: result.archived })}`}{' '}
            <Link to="/">{t('catalog.goHome')}</Link>
          </p>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="muted">{t('catalog.noMatch')}</p>
      ) : (
        <VirtualList
          items={shown}
          rowHeightRem={4.75}
          getKey={(w) => w.id}
          label={t('catalog.type.lemmi')}
          renderRow={(w) => {
            const old = known.find(w);
            return (
              <label
                className="catalog-word"
                data-testid="catalog-word"
                data-known={old ? true : undefined}
              >
                <input
                  type="checkbox"
                  checked={!!old || selection.ids.has(w.id)}
                  disabled={!!old || busy}
                  onChange={() => selection.toggle(w.id)}
                />
                <span className="catalog-word__zh hanzi" lang="zh-CN">
                  {w.simplified}
                </span>
                <span className="catalog-word__body">
                  <Pinyin text={w.pinyin} className="catalog-word__pinyin" />
                  <span className="catalog-word__meaning">{meaning(w)}</span>
                </span>
                <span className="catalog-word__tags">
                  {old && (
                    <span className="catalog-known">
                      {t(old.archived ? 'catalog.knownArchived' : 'catalog.known')}
                    </span>
                  )}
                  <VerifyTag source={w.source} />
                </span>
              </label>
            );
          }}
        />
      )}
      <SelectionBar
        count={chosen.length}
        busy={busy}
        onAdd={() => void add(chosen)}
        onClear={selection.clear}
      />
    </>
  );
}
