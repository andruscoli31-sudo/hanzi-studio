// Pagina dell'albero della rete di una parola: indirizzo proprio, si può condividere e tornare alla scheda.
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RelationMap } from './RelationMap';

export function RelationTreePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id = '' } = useParams();
  return (
    <article className="rtree-page">
      <p>
        <Link to={`/archivio/lemma/${id}`}>← {t('network.backToCard')}</Link>
      </p>
      <h1>{t('network.treeTitle')}</h1>
      <p className="muted">{t('network.treeHint')}</p>
      <RelationMap
        key={id}
        rootId={id}
        onCenter={(next) => navigate(`/archivio/lemma/${next}/rete`, { replace: true })}
      />
    </article>
  );
}
