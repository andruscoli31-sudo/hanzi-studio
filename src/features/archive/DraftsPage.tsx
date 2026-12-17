// Bozze: parole incomplete, prompt da copiare per l'AI e applicazione della risposta JSON dopo anteprima e conferma.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { copyText } from '../../app/clipboard';
import { DEFAULT_SEARCH } from '../../core/search';
import {
  fillPrompt,
  listDrafts,
  parseDraftResponse,
  planDraftChanges,
} from '../../core/drafts';
import type { DraftIssue, DraftPlan } from '../../core/drafts';

export const SETTING_DRAFTS_PROMPT = 'drafts.prompt';

/** Una riga di messaggio per un problema, con la riga del testo incollato. */
function issueText(t: TFunction, issue: DraftIssue): string {
  const where =
    issue.line === null
      ? t('drafts.lineUnknown')
      : t('drafts.lineN', { line: issue.line });
  return t(`drafts.issue.${issue.code}`, { where, detail: issue.detail ?? '' });
}

export function DraftsPage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const { data: items } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, archived: 'active' }),
    [],
  );
  const drafts = useMemo(() => listDrafts((items ?? []).map((i) => i.lemma)), [items]);

  // Il testo del prompt è salvato nelle impostazioni; finché non lo cambi vale quello predefinito.
  const defaultPrompt = t('drafts.defaultPrompt');
  const [prompt, setPrompt] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void repo.getSetting<string>(SETTING_DRAFTS_PROMPT).then((saved) => {
      if (alive) setPrompt(saved ?? '');
    });
    return () => {
      alive = false;
    };
  }, [repo]);
  const promptText = prompt === null || prompt === '' ? defaultPrompt : prompt;
  const savePrompt = (value: string) => {
    setPrompt(value);
    void repo.setSetting(SETTING_DRAFTS_PROMPT, value);
  };

  const [copyState, setCopyState] = useState<'' | 'ok' | 'fail'>('');
  const copy = async () => {
    const ok = await copyText(
      fillPrompt(
        promptText,
        drafts.map((d) => d.lemma),
      ),
    );
    setCopyState(ok ? 'ok' : 'fail');
  };

  const [pasted, setPasted] = useState('');
  const [plan, setPlan] = useState<DraftPlan | null>(null);
  const [issues, setIssues] = useState<DraftIssue[]>([]);
  const [applied, setApplied] = useState<number | null>(null);

  const check = async () => {
    setApplied(null);
    const parsed = parseDraftResponse(pasted);
    if (parsed.fatal) {
      setPlan(null);
      setIssues(parsed.issues);
      return;
    }
    // Il confronto è con tutte le parole attive, non solo con le bozze: l'AI può correggere anche altre.
    const lemmas = (await repo.search({ ...DEFAULT_SEARCH, archived: 'active' })).map(
      (i) => i.lemma,
    );
    const next = planDraftChanges(parsed.items, lemmas);
    setPlan(next);
    setIssues([...parsed.issues, ...next.issues]);
  };

  const apply = async () => {
    if (!plan || plan.changes.length === 0) return;
    const n = await repo.applyDraftChanges(plan.changes);
    setApplied(n);
    setPlan(null);
    setIssues([]);
    setPasted('');
  };

  return (
    <section>
      <div className="page-head">
        <h1>{t('drafts.title')}</h1>
        <div className="toolbar">
          <Link to="/archivio" className="button button--secondary">
            {t('nav.archive')}
          </Link>
          <Link to="/archivio/hsk" className="button button--secondary">
            {t('archive.hskGrid')}
          </Link>
        </div>
      </div>
      <p className="muted">{t('drafts.intro')}</p>

      {items === undefined ? (
        <p>{t('drafts.loading')}</p>
      ) : drafts.length === 0 ? (
        <div className="card empty">
          <p>{t('drafts.empty')}</p>
        </div>
      ) : (
        <div className="card">
          <p role="status" data-testid="drafts-count">
            {t('drafts.count', { count: drafts.length })}
          </p>
          <ul className="plain-list" aria-label={t('drafts.title')}>
            {drafts.map(({ lemma, reasons }) => (
              <li key={lemma.id} data-testid="draft-item">
                <Link to={`/archivio/lemma/${lemma.id}`}>
                  <span className="hanzi" lang="zh-CN">
                    {lemma.simplified}
                  </span>
                </Link>{' '}
                {reasons.map((r) => (
                  <span key={r} className="badge badge--warning">
                    {t(`drafts.reason.${r}`)}
                  </span>
                ))}
              </li>
            ))}
          </ul>
          <div className="toolbar">
            <button type="button" className="button" onClick={() => void copy()}>
              {t('drafts.copyPrompt')}
            </button>
          </div>
          {copyState && (
            <p
              role="status"
              className={copyState === 'ok' ? 'status--ok' : 'field__error'}
            >
              {copyState === 'ok' ? t('drafts.copied') : t('drafts.copyFailed')}
            </p>
          )}
        </div>
      )}

      <details className="card">
        <summary>{t('drafts.promptTitle')}</summary>
        <label className="field__label" htmlFor="drafts-prompt">
          {t('drafts.promptTitle')}
        </label>
        <textarea
          id="drafts-prompt"
          className="input draft-prompt"
          value={promptText}
          onChange={(e) => savePrompt(e.target.value)}
        />
        <p className="field__hint">{t('drafts.promptHint')}</p>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => savePrompt('')}
        >
          {t('drafts.promptReset')}
        </button>
      </details>

      <div className="card">
        <h2>{t('drafts.pasteTitle')}</h2>
        <label className="field__label" htmlFor="drafts-paste">
          {t('drafts.pasteHint')}
        </label>
        <textarea
          id="drafts-paste"
          className="input draft-prompt"
          value={pasted}
          onChange={(e) => {
            setPasted(e.target.value);
            setPlan(null);
            setIssues([]);
            setApplied(null);
          }}
        />
        <div className="toolbar">
          <button type="button" className="button" onClick={() => void check()}>
            {t('drafts.check')}
          </button>
        </div>

        {issues.length > 0 && (
          <div role="alert" data-testid="drafts-issues">
            <h3>{t('drafts.issuesTitle')}</h3>
            <ul>
              {issues.map((issue, i) => (
                <li key={i} className="field__error">
                  {issueText(t, issue)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {plan && (
          <div data-testid="drafts-preview">
            <h3>{t('drafts.previewTitle')}</h3>
            {plan.unchanged > 0 && (
              <p className="muted">{t('drafts.unchanged', { count: plan.unchanged })}</p>
            )}
            {plan.changes.length === 0 ? (
              <p>{t('drafts.nothing')}</p>
            ) : (
              <>
                <table className="draft-preview">
                  <tbody>
                    {plan.changes.map((c) =>
                      c.fields.map((f, i) => (
                        <tr key={`${c.lemmaId}-${f.field}`}>
                          <th scope="row" className="hanzi" lang="zh-CN">
                            {i === 0 ? c.zh : ''}
                          </th>
                          <td>{t(`drafts.field.${f.field}`)}</td>
                          <td className="muted">{f.from || t('drafts.empty_value')}</td>
                          <td>→ {f.to}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
                <button type="button" className="button" onClick={() => void apply()}>
                  {t('drafts.apply', { count: plan.changes.length })}
                </button>
              </>
            )}
          </div>
        )}
        {applied !== null && (
          <p role="status" className="status--ok" data-testid="drafts-applied">
            {t('drafts.applied', { count: applied })}
          </p>
        )}
      </div>
    </section>
  );
}
