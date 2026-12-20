// Nuovo testo o modifica: titolo, testo cinese, fonte obbligatoria; importazione da file .txt o .md.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import {
  TEXT_FILE_ACCEPT,
  isTextFileName,
  textFromFile,
  validateText,
} from '../../core/reader';
import type { ReadingText, TextInput } from '../../core/reader';

export function TextFormPage() {
  const { id } = useParams();
  const { data: existing } = useRepoQuery(
    async (r) => (id ? await r.getText(id) : null),
    [id],
  );
  const { t } = useTranslation();
  if (id && existing === undefined) return <p>{t('common.loading')}</p>;
  return <TextForm key={existing?.id ?? 'new'} existing={existing ?? null} />;
}

function TextForm({ existing }: { existing: ReadingText | null }) {
  const { t } = useTranslation();
  const { repo } = useData();
  const navigate = useNavigate();
  const [input, setInput] = useState<TextInput>({
    title: existing?.title ?? '',
    body: existing?.body ?? '',
    source: existing?.source ?? '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!isTextFileName(file.name)) return setError(t('reader.errors.fileType'));
    const read = textFromFile(file.name, await file.text());
    setInput((prev) => ({ ...read, source: prev.source }));
    setError('');
  };

  const save = async () => {
    const problem = validateText(input);
    if (problem) return setError(t(problem));
    setBusy(true);
    try {
      const text = existing
        ? await repo.updateText(existing.id, input)
        : await repo.createText(input);
      navigate(`/immersione/testo/${text.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <section>
      <p>
        <Link className="back-link" to="/immersione">
          ← {t('reader.backToList')}
        </Link>
      </p>
      <h1>{existing ? t('reader.editText') : t('reader.newText')}</h1>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {!existing && (
          <label className="field">
            <span className="field__label">{t('reader.importFile')}</span>
            <input
              type="file"
              accept={TEXT_FILE_ACCEPT}
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
            <span className="field__hint">{t('reader.importHint')}</span>
          </label>
        )}
        <label className="field">
          <span className="field__label">{t('reader.fields.title')}</span>
          <input
            className="input"
            value={input.title}
            onChange={(e) => setInput({ ...input, title: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="field__label">{t('reader.fields.body')}</span>
          <textarea
            className="input hanzi"
            lang="zh-Hans"
            rows={10}
            value={input.body}
            onChange={(e) => setInput({ ...input, body: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="field__label">{t('reader.fields.source')}</span>
          <input
            className="input"
            value={input.source}
            onChange={(e) => setInput({ ...input, source: e.target.value })}
          />
          <span className="field__hint">{t('reader.fields.sourceHint')}</span>
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="button" disabled={busy}>
          {t('reader.save')}
        </button>
      </form>
    </section>
  );
}
