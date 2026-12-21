import { useWordSplitter } from '../../app/useWordSplitter';
// Leggi un testo: incolla un testo, vedi le parole non ancora in archivio evidenziate e salvalo come testo da leggere.
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { buildWordIndex, segmentText, validateText } from '../../core/reader';
import type { TextInput } from '../../core/reader';
import { newWordsOf } from '../../core/textImport';

export function ReadPage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const navigate = useNavigate();
  const [input, setInput] = useState<TextInput>({ title: '', body: '', source: '' });
  const [checked, setChecked] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: index } = useRepoQuery(
    async (r) =>
      checked ? buildWordIndex(await r.findLemmasInText(checked)) : new Map(),
    [checked],
  );

  const splitter = useWordSplitter();
  const sentences = useMemo(
    () => (checked && index ? segmentText(checked, index, {}, splitter) : []),
    [checked, index, splitter],
  );
  const newWords = useMemo(() => newWordsOf(sentences), [sentences]);

  const check = () => {
    setChecked(input.body);
    setError(null);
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

  return (
    <section>
      <p>
        <Link className="back-link" to="/archivio">
          ← {t('reader.backToList')}
        </Link>
      </p>
      <h1>{t('archiveTools.read.title')}</h1>
      <div className="card">
        <label className="field">
          <span className="field__label">{t('reader.fields.body')}</span>
          <textarea
            className="input hanzi"
            lang="zh-Hans"
            rows={8}
            value={input.body}
            onChange={(e) => setInput({ ...input, body: e.target.value })}
          />
        </label>
        <div className="actions">
          <button
            type="button"
            className="button"
            onClick={check}
            disabled={!input.body.trim()}
          >
            {t('archiveTools.read.check')}
          </button>
        </div>
      </div>

      {checked && (
        <div className="card">
          <h2>{t('archiveTools.read.preview')}</h2>
          <p className="hanzi" lang="zh-Hans" data-testid="read-text">
            {sentences.map((s) => (
              <span key={s.index}>
                {s.tokens.map((tok, i) =>
                  tok.kind === 'word' && tok.lemmaId === null ? (
                    <Link
                      key={i}
                      to="/bozze"
                      className="word-new"
                      data-testid="word-new"
                      title={t('archiveTools.read.newWordHint')}
                    >
                      {tok.text}
                    </Link>
                  ) : (
                    <span key={i}>{tok.text}</span>
                  ),
                )}
              </span>
            ))}
          </p>
          <p>
            <strong>{t('archiveTools.read.newCount', { count: newWords.length })}</strong>
          </p>
          {newWords.length > 0 && (
            <p className="hanzi" lang="zh-Hans">
              {newWords.join(' · ')}
            </p>
          )}
          <p className="muted">{t('archiveTools.read.limit')}</p>
        </div>
      )}

      {checked && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <label className="field">
            <span className="field__label">{t('reader.fields.title')}</span>
            <input
              className="input"
              value={input.title}
              onChange={(e) => setInput({ ...input, title: e.target.value })}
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
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="actions">
            <button type="submit" className="button" disabled={busy}>
              {t('archiveTools.read.save')}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
