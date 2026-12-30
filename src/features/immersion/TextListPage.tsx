// Elenco dei testi del lettore, con lunghezza e data; da qui si crea o importa un testo, e si esportano/importano in CSV.
import { EmptyScene, Loading } from '../../app/Quiet';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LibraryBig, Plus } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { parseCsv, toCsv } from '../../core/csv';
import { validateText } from '../../core/reader';
import type { TextInput } from '../../core/reader';

const HEADERS = ['title', 'source', 'body', 'createdAt'] as const;

export function TextListPage() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const { data: texts, reload } = useRepoQuery((r) => r.listTexts(), []);
  const [message, setMessage] = useState<string | null>(null);

  const exportCsv = () => {
    const csv = toCsv(
      [...HEADERS],
      (texts ?? []).map((x) => [x.title, x.source, x.body, x.createdAt]),
    );
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `testi-hanzi-studio-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importCsv = async (file: File | undefined) => {
    if (!file) return;
    const rows = parseCsv(await file.text());
    const [header, ...body] = rows;
    const col = (name: string) => header?.indexOf(name) ?? -1;
    if (col('title') < 0 || col('body') < 0 || col('source') < 0) {
      setMessage(t('reader.csv.badHeader'));
      return;
    }
    let added = 0;
    const skipped: number[] = [];
    for (const [i, row] of body.entries()) {
      const input: TextInput = {
        title: row[col('title')] ?? '',
        source: row[col('source')] ?? '',
        body: row[col('body')] ?? '',
      };
      if (validateText(input)) {
        skipped.push(i + 2);
        continue;
      }
      await repo.createText(input);
      added += 1;
    }
    reload();
    setMessage(
      t('reader.csv.result', {
        added,
        skipped: skipped.length,
        lines: skipped.join(', '),
      }),
    );
  };

  return (
    <section>
      <h1 className="sr-only">{t('nav.immersion')}</h1>
      <p>{t('reader.intro')}</p>
      <p>
        <Link className="button" to="/immersione/nuovo">
          <Plus aria-hidden="true" size={18} /> {t('reader.newText')}
        </Link>{' '}
        <Link className="button button--secondary" to="/archivio/catalogo?tipo=testi">
          <LibraryBig aria-hidden="true" size={18} /> {t('reader.fromCatalog')}
        </Link>
      </p>
      {message && <p role="status">{message}</p>}
      {texts === undefined ? (
        <Loading />
      ) : texts.length === 0 ? (
        <EmptyScene>
          <p className="card">{t('reader.empty')}</p>
        </EmptyScene>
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
      <details>
        <summary>{t('reader.csv.title')}</summary>
        <button
          type="button"
          className="button button--secondary"
          onClick={exportCsv}
          disabled={!texts?.length}
        >
          {t('reader.csv.export')}
        </button>
        <label className="field">
          <span className="field__label">{t('reader.csv.import')}</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void importCsv(e.target.files?.[0])}
          />
          <span className="field__hint">{t('reader.csv.hint')}</span>
        </label>
        <p className="muted small">{t('reader.legacyNote')}</p>
      </details>
    </section>
  );
}
