// Elenco dei testi del lettore, con lunghezza e data; da qui si crea o importa un testo.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { useRepoQuery } from '../../app/DataContext';

export function TextListPage() {
  const { t, i18n } = useTranslation();
  const { data: texts } = useRepoQuery((r) => r.listTexts(), []);
  return (
    <section>
      <h1>{t('nav.immersion')}</h1>
      <p>{t('reader.intro')}</p>
      <p>
        <Link className="button" to="/immersione/nuovo">
          <Plus aria-hidden="true" size={18} /> {t('reader.newText')}
        </Link>
      </p>
      {texts === undefined ? (
        <p>{t('common.loading')}</p>
      ) : texts.length === 0 ? (
        <p className="card">{t('reader.empty')}</p>
      ) : (
        <ul className="plain-list text-list">
          {texts.map((text) => (
            <li key={text.id} className="card">
              <Link to={`/immersione/testo/${text.id}`}>
                <strong>{text.title}</strong>
              </Link>
              <p className="muted small">
                {t('reader.listMeta', {
                  count: [...text.body].filter((c) => /\p{Script=Han}/u.test(c)).length,
                  date: new Date(text.updatedAt).toLocaleDateString(i18n.language),
                  source: text.source,
                })}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">{t('reader.legacyNote')}</p>
    </section>
  );
}
