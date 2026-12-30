// In fondo alle Impostazioni: la porta verso «Elimina tutto». Qui non si cancella niente.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OctagonAlert } from 'lucide-react';

export function EraseAllEntry() {
  const { t } = useTranslation();
  return (
    <section className="card card--danger" aria-labelledby="erase-entry-title">
      <h2 id="erase-entry-title">{t('eraseAll.title')}</h2>
      <p>{t('eraseAll.entry')}</p>
      <Link className="button button--danger" to="/impostazioni/elimina-tutto">
        <OctagonAlert aria-hidden="true" size={18} /> {t('eraseAll.open')}
      </Link>
    </section>
  );
}
