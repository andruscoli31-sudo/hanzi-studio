// Lettura proposta dopo il ripasso quando non c'è un testo adatto: le frasi d'esempio dei lemmi ripassati.
import { Loading } from '../../app/Quiet';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { ReaderView } from './ReaderView';

export function ExamplesReadingPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const ids = (params.get('l') ?? '').split(',').filter(Boolean);
  const { data: body } = useRepoQuery(
    async (r) => {
      const lists = await Promise.all(ids.map((id) => r.listExamples(id)));
      const unique = new Map(lists.flat().map((e) => [e.id, e.chinese.trim()]));
      return [...unique.values()].join('\n');
    },
    [ids.join(',')],
  );
  return (
    <article>
      <p>
        <Link className="back-link" to="/immersione">
          ← {t('reader.backToList')}
        </Link>
      </p>
      <h1>{t('reader.examplesTitle')}</h1>
      <p className="muted small">{t('reader.examplesHint')}</p>
      {body === undefined ? (
        <Loading />
      ) : body ? (
        <ReaderView body={body} />
      ) : (
        <p>{t('reader.examplesEmpty')}</p>
      )}
    </article>
  );
}
