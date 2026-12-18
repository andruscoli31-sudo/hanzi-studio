// Importazione della risposta IA: incolla il JSON, controlla ogni elemento, poi salva nelle sezioni.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { AI_PATTERN, parseAiImport, planAiImport } from '../../core/aiImport';
import type { AiPlan } from '../../core/aiImport';
import { Link } from 'react-router-dom';

export function ImportPage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const [text, setText] = useState('');
  const [plan, setPlan] = useState<AiPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const check = () => {
    setDone(null);
    const parsed = parseAiImport(text);
    if (!parsed.ok) {
      setPlan(null);
      setError(t(`aiImport.error.${parsed.error}`));
      return;
    }
    setError(null);
    setPlan(planAiImport(parsed.items));
  };

  const save = async () => {
    if (!plan || plan.accepted.length === 0) return;
    const res = await repo.importAiItems(plan.accepted);
    setDone(
      t('aiImport.saved', { count: res.saved }) +
        (res.skippedWords.length
          ? ' ' + t('aiImport.skipped', { words: res.skippedWords.join(', ') })
          : ''),
    );
    setPlan(null);
    setText('');
  };

  return (
    <section>
      <h1>{t('aiImport.title')}</h1>
      <p className="muted">{t('aiImport.intro')}</p>

      <div className="card">
        <details>
          <summary>{t('aiImport.pattern')}</summary>
          <pre className="brain-prompt" lang="it">
            {AI_PATTERN}
          </pre>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void navigator.clipboard?.writeText(AI_PATTERN)}
          >
            {t('aiImport.copyPattern')}
          </button>
        </details>
      </div>

      <div className="card">
        <label className="field">
          <span className="field__label">{t('aiImport.paste')}</span>
          <textarea
            className="input"
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="toolbar">
          <button
            type="button"
            className="button"
            onClick={check}
            disabled={!text.trim()}
          >
            {t('aiImport.check')}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </div>

      {plan && (
        <div className="card" data-testid="import-preview">
          <h2>{t('aiImport.preview')}</h2>
          <ul className="plain-list">
            {Object.entries(plan.counts).map(([section, n]) => (
              <li key={section}>
                {t(`materials.section.${section}`, { defaultValue: section })}: {n}
              </li>
            ))}
          </ul>
          {plan.rejected.length > 0 && (
            <>
              <h3>{t('aiImport.rejected', { count: plan.rejected.length })}</h3>
              <ul className="plain-list">
                {plan.rejected.map((r) => (
                  <li key={r.index}>
                    #{r.index + 1} ({r.kind}):{' '}
                    {t(`aiImport.reason.${r.reason}`, { defaultValue: r.reason })}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="toolbar">
            <button
              type="button"
              className="button"
              onClick={save}
              disabled={plan.accepted.length === 0}
            >
              {t('aiImport.save')}
            </button>
          </div>
        </div>
      )}

      {done && (
        <div className="card">
          <p role="status">{done}</p>
          <Link to="/brain">{t('aiImport.backToBrain')}</Link>
        </div>
      )}
    </section>
  );
}
