// Catalogo → Frasi: si aggiungono come esempi alle parole già in archivio.
import { TappableZh } from '../../app/TappableZh';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogStatus } from '../../app/CatalogStatus';
import { useData, useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { useCatalogQuery } from '../../app/useCatalog';
import type { CatalogLevel } from '../../core/catalogo';
import { DEFAULT_SEARCH } from '../../core/search';
import { catalogSearch } from './catalogView';
import { PagedList, SelectionBar, VerifyTag } from './parts';
import { useSelection } from './useSelection';

export function CatalogPhrases({ level, query }: { level: CatalogLevel; query: string }) {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const phrases = useCatalogQuery((c) => c.load('frasi', level), [level]);
  const { data: archive } = useRepoQuery(async (r) => {
    const [lemmas, examples] = await Promise.all([
      r.search({ ...DEFAULT_SEARCH, archived: 'active' }),
      r.listAllExamples(),
    ]);
    return {
      words: new Set(lemmas.map((i) => i.lemma.simplified)),
      sentences: new Set(examples.map((e) => e.chinese.trim())),
    };
  }, []);
  const search = useMemo(() => catalogSearch(phrases.data ?? []), [phrases.data]);
  const shown = useMemo(() => search(query), [search, query]);
  const selection = useSelection();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (!phrases.data || !archive) return <CatalogStatus query={phrases} />;
  const chosen = phrases.data.filter((p) => selection.ids.has(p.id));
  const add = async () => {
    setBusy(true);
    try {
      const { added } = await repo.addCatalogPhrases(chosen);
      setMessage(t('catalog.addedExamples', { count: added }));
      selection.clear();
    } catch {
      setMessage(t('catalog.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="muted">{t('catalog.phrasesHint')}</p>
      <p role="status">{message}</p>
      <PagedList
        key={query}
        items={shown}
        label={t('catalog.type.frasi')}
        className="catalog-phrases"
        render={(p) => {
          const known = archive.sentences.has(p.zh.trim());
          const usable = p.words.some((w) => archive.words.has(w));
          return (
            <label className="catalog-phrase" data-known={known || undefined}>
              <input
                type="checkbox"
                checked={known || selection.ids.has(p.id)}
                disabled={known || !usable || busy}
                onChange={() => selection.toggle(p.id)}
              />
              <span className="catalog-line">
                <span className="catalog-line__zh" lang="zh-CN">
                  <TappableZh
                    text={p.zh}
                    translation={(i18n.language.startsWith('en') && p.en) || p.it}
                  />
                </span>
                <Pinyin text={p.pinyin} />
                <span className="catalog-line__tr">
                  {(i18n.language.startsWith('en') && p.en) || p.it}
                </span>
                <span className="catalog-line__foot">
                  <VerifyTag source={p.source} />
                  {known ? (
                    <span className="catalog-known">{t('catalog.known')}</span>
                  ) : (
                    !usable && (
                      <span className="muted small">
                        {t('catalog.phraseNeeds', { words: p.words.join(' · ') })}
                      </span>
                    )
                  )}
                </span>
              </span>
            </label>
          );
        }}
      />
      <SelectionBar
        count={chosen.length}
        busy={busy}
        onAdd={() => void add()}
        onClear={selection.clear}
      />
    </>
  );
}
