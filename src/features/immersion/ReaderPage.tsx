// Pagina di lettura di un testo salvato: titolo, fonte, lettore, modifica e archiviazione.
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { ReaderView } from './ReaderView';

export function ReaderPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { repo } = useData();
  const navigate = useNavigate();
  const { data: text } = useRepoQuery((r) => r.getText(id), [id]);

  if (text === undefined) return <p>{t('common.loading')}</p>;
  if (text === null || text.archived) {
    return (
      <section>
        <h1>{t('reader.notFound')}</h1>
        <Link className="back-link" to="/immersione">
          {t('reader.backToList')}
        </Link>
      </section>
    );
  }
  return (
    <article>
      <p>
        <Link className="back-link" to="/immersione">
          ← {t('reader.backToList')}
        </Link>
      </p>
      <h1>{text.title}</h1>
      <p className="muted small">{t('reader.sourceLabel', { source: text.source })}</p>
      <ReaderView
        body={text.body}
        customWords={text.customWords}
        splitWords={text.splitWords}
        onSegmentation={(next) => void repo.updateText(text.id, next)}
      />
      <div className="toolbar">
        <Link
          className="button button--secondary"
          to={`/immersione/testo/${text.id}/modifica`}
        >
          {t('reader.editText')}
        </Link>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => {
            if (!window.confirm(t('reader.archiveConfirm'))) return;
            void repo.archiveText(text.id).then(() => navigate('/immersione'));
          }}
        >
          {t('reader.archiveText')}
        </button>
      </div>
    </article>
  );
}
