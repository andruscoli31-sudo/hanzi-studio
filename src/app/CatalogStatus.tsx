// Attesa o errore di lettura del catalogo, con il pulsante per riprovare.
import { useTranslation } from 'react-i18next';
import type { CatalogQuery } from './useCatalog';

export function CatalogStatus({ query }: { query: CatalogQuery<unknown> }) {
  const { t } = useTranslation();
  if (!query.failed) return <p role="status">{t('common.loading')}</p>;
  return (
    <div className="card" role="alert">
      <p>{t('catalog.unavailable')}</p>
      <button type="button" className="button" onClick={query.retry}>
        {t('catalog.retry')}
      </button>
    </div>
  );
}
