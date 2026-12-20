// Aggiungi all'archivio: testo incollato o allegato (.txt, .md, .csv, .xlsx), con prompt di impaginazione copiabile e salvataggio come testo.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { copyText } from '../../app/clipboard';
import { validateText } from '../../core/reader';
import type { TextInput } from '../../core/reader';
import { IMPORT_FILE_ACCEPT, readImportedFile } from '../../core/textImport';

export function AddPage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const navigate = useNavigate();
  const [input, setInput] = useState<TextInput>({ title: '', body: '', source: '' });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const imported = await readImportedFile(file);
      if (!imported) return setError(t('archiveTools.add.fileKind'));
      setInput((prev) => ({
        ...prev,
        title: prev.title || imported.title,
        body: imported.body,
      }));
      setError(null);
      setNotice(t('archiveTools.add.fileLoaded', { name: file.name }));
    } catch {
      setError(t('archiveTools.add.fileError'));
    }
  };

  const save = async () => {
    const problem = validateText(input);
    if (problem) return setError(t(problem));
    setBusy(true);
    try {
      const text = await repo.createText(input);
      navigate(`/immersione/testo/${text.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const copyPrompt = async () => {
    const ok = await copyText(t('layoutPrompt.defaultText'));
    setNotice(ok ? t('archive.copied') : t('archive.copyFailed'));
  };

  return (
    <section>
      <p>
        <Link className="back-link" to="/archivio">
          ← {t('reader.backToList')}
        </Link>
      </p>
      <h1>{t('archiveTools.add.title')}</h1>
      <p className="muted">{t('archiveTools.add.intro')}</p>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="field">
          <span className="field__label">{t('archiveTools.add.titleField')}</span>
          <input
            className="input"
            value={input.title}
            onChange={(e) => setInput({ ...input, title: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="field__label">{t('archiveTools.add.paste')}</span>
          <textarea
            className="input hanzi"
            lang="zh-Hans"
            rows={8}
            value={input.body}
            onChange={(e) => setInput({ ...input, body: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="field__label">{t('archiveTools.add.attach')}</span>
          <input
            type="file"
            accept={IMPORT_FILE_ACCEPT}
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <span className="field__hint">{t('archiveTools.add.attachHint')}</span>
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
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        <div className="actions">
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void copyPrompt()}
          >
            {t('archiveTools.add.copyPrompt')}
          </button>
          <button type="submit" className="button" disabled={busy}>
            {t('archiveTools.add.save')}
          </button>
        </div>
      </form>
    </section>
  );
}
