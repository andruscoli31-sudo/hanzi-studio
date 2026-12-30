// Pagina di lettura di un testo salvato: titolo, fonte, lettore, modifica e archiviazione.
import { Loading } from '../../app/Quiet';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { pondReady } from '../../core/pond/switch';
import { ReaderView } from './ReaderView';

export function ReaderPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { repo } = useData();
  const navigate = useNavigate();
  const { data: text } = useRepoQuery((r) => r.getText(id), [id]);
  const { data: read } = useRepoQuery(
    async (r) => (await r.pond.readTextIds()).has(id),
    [id],
  );
  /** Aperto da un obiettivo del giorno: finita la lettura si torna in Home. */
  const fromGoal = useSearchParams()[0].get('obiettivo') === '1';

  if (text === undefined) return <Loading />;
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
      {pondReady() && (
        <div className="reader-end">
          {read && !fromGoal ? (
            <p className="reader-end__done" role="status">
              <Check aria-hidden="true" size={18} /> {t('goals.read')}
            </p>
          ) : (
            <button
              type="button"
              className="button"
              onClick={() =>
                void repo.pond.markTextRead(text.id).then(() => fromGoal && navigate('/'))
              }
            >
              <Check aria-hidden="true" size={18} /> {t('goals.markRead')}
            </button>
          )}
        </div>
      )}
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
