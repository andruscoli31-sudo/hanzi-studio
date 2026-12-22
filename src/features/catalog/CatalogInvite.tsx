// Invito della Home con l'archivio vuoto: «Inizia dal catalogo» e scelta del livello.
import { useTranslation } from 'react-i18next';
import { CatalogStatus } from '../../app/CatalogStatus';
import { useCatalogQuery } from '../../app/useCatalog';
import { LevelShelf } from './LevelShelf';

export function CatalogInvite() {
  const { t } = useTranslation();
  const manifest = useCatalogQuery((c) => c.manifest(), []);
  return (
    <div className="card catalog-invite" data-testid="catalog-invite">
      <h2>{t('catalog.inviteTitle')}</h2>
      <p>{t('catalog.inviteText')}</p>
      {manifest.data ? (
        <LevelShelf manifest={manifest.data} />
      ) : (
        <CatalogStatus query={manifest} />
      )}
    </div>
  );
}
