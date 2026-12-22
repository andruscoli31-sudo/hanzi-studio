// Archivio → Catalogo: livello sullo scaffale, tipo di contenuto, ricerca ed elenco. Lo stato della pagina è nell'indirizzo.
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CatalogStatus } from '../../app/CatalogStatus';
import { PageHeading } from '../../app/PageHeading';
import { useCatalogQuery } from '../../app/useCatalog';
import { CATALOG_TYPES } from '../../core/catalogo';
import { readLevel, readType, TYPE_ZH } from './catalogView';
import { CatalogPhrases } from './CatalogPhrases';
import { CatalogGrammarList, CatalogMistakes, CatalogReadings } from './CatalogLists';
import { CatalogWords } from './CatalogWords';
import { LevelShelf } from './LevelShelf';

export function CatalogPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const manifest = useCatalogQuery((c) => c.manifest(), []);
  const level = readLevel(params.get('livello'));
  const type = readType(params.get('tipo'));
  const query = params.get('q') ?? '';
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  // La chiave azzera elenco e selezione quando cambiano livello o tipo.
  const list = { key: `${type}-${level}`, level, query };

  return (
    <section className="catalog" data-level={level}>
      <PageHeading
        title={t('catalog.title')}
        section="dict"
        back="/archivio"
        backLabel={t('grammar.backToArchive')}
      />
      <p className="catalog__intro">{t('catalog.intro')}</p>
      {!manifest.data ? (
        <CatalogStatus query={manifest} />
      ) : (
        <>
          <LevelShelf manifest={manifest.data} current={level} type={type} />
          <div className="catalog-types" role="group" aria-label={t('catalog.types')}>
            {CATALOG_TYPES.map((x) => (
              <button
                key={x}
                type="button"
                className="catalog-types__item"
                aria-pressed={x === type}
                onClick={() => set('tipo', x)}
              >
                <span aria-hidden="true" lang="zh-CN">
                  {TYPE_ZH[x]}
                </span>
                {t(`catalog.type.${x}`)}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="input catalog-search"
            aria-label={t('catalog.search')}
            placeholder={t('catalog.search')}
            value={query}
            autoComplete="off"
            onChange={(e) => set('q', e.target.value)}
          />
          {!manifest.data.files.some((f) => f.type === type && f.level === level) ? (
            <p className="muted">{t('catalog.empty')}</p>
          ) : type === 'lemmi' ? (
            <CatalogWords {...list} key={list.key} />
          ) : type === 'frasi' ? (
            <CatalogPhrases {...list} key={list.key} />
          ) : type === 'grammatica' ? (
            <CatalogGrammarList {...list} key={list.key} />
          ) : type === 'errori' ? (
            <CatalogMistakes {...list} key={list.key} />
          ) : (
            <CatalogReadings {...list} key={list.key} type={type} />
          )}
        </>
      )}
      <p className="catalog__note muted small">{t('catalog.note')}</p>
    </section>
  );
}
