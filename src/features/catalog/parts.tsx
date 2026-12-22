// Pezzi comuni delle pagine del catalogo: etichetta «da verificare», elenco a pagine, barra della selezione, ricerca vuota.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogOrigin } from '../../core/catalogo';

export function VerifyTag({ source }: { source: CatalogOrigin }) {
  const { t } = useTranslation();
  if (source.review !== 'toVerify') return null;
  return <span className="catalog-verify">{t('catalog.toVerify')}</span>;
}

const PAGE = 30;

/** Le prime 30 voci, poi altre 30 alla volta. */
export function PagedList<T extends { id: string }>({
  items,
  label,
  className,
  render,
}: {
  items: readonly T[];
  label: string;
  className: string;
  render: (item: T) => ReactNode;
}) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(PAGE);
  if (!items.length) return <p className="muted">{t('catalog.noMatch')}</p>;
  return (
    <>
      <ul className={`plain-list ${className}`} aria-label={label}>
        {items.slice(0, shown).map((i) => (
          <li key={i.id} data-testid="catalog-item">
            {render(i)}
          </li>
        ))}
      </ul>
      {items.length > shown && (
        <button
          type="button"
          className="button button--secondary catalog-more"
          onClick={() => setShown(shown + PAGE)}
        >
          {t('catalog.more', { count: Math.min(PAGE, items.length - shown) })}
        </button>
      )}
    </>
  );
}

/** Barra in basso con quante voci sono scelte e il pulsante per aggiungerle. */
export function SelectionBar({
  count,
  busy,
  onAdd,
  onClear,
}: {
  count: number;
  busy: boolean;
  onAdd: () => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  if (!count) return null;
  return (
    <div
      className="catalog-bar"
      role="region"
      aria-label={t('catalog.selected', { count })}
    >
      <b>{t('catalog.selected', { count })}</b>
      <button type="button" className="catalog-bar__clear" onClick={onClear}>
        {t('catalog.clear')}
      </button>
      <button type="button" className="button" disabled={busy} onClick={onAdd}>
        {t(busy ? 'catalog.adding' : 'catalog.add')}
      </button>
    </div>
  );
}
