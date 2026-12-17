// Bozze: parole da completare, «+» per aggiungere parole, frasi e testi, prompt per l'AI e lettura della risposta con anteprima e conferma.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { copyText } from '../../app/clipboard';
import { DEFAULT_SEARCH } from '../../core/search';
import { listDrafts, parseDraftLines, planDraftChanges } from '../../core/drafts';
import type { DraftIssue, DraftPlan } from '../../core/drafts';
import { Pinyin } from '../../app/Pinyin';
import { meaningText } from '../../core/lemmaText';

export const SETTING_DRAFTS_PROMPT = 'drafts.prompt';

/** Una riga di messaggio per un problema, con la riga del testo incollato. */
function issueText(t: TFunction, issue: DraftIssue): string {
  return t(`drafts.issue.${issue.code}`, {
    line: issue.line,
    detail: issue.detail ?? '',
  });
}

export function DraftsPage() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const { data: items } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, archived: 'active' }),
    [],
  );
  const drafts = useMemo(() => listDrafts((items ?? []).map((i) => i.lemma)), [items]);

  // Il prompt è salvato nelle impostazioni; finché non lo cambi vale quello predefinito.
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
  const copy = async () => setCopyState((await copyText(promptText)) ? 'ok' : 'fail');

  const [addOpen, setAddOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const [plan, setPlan] = useState<DraftPlan | null>(null);
  const [issues, setIssues] = useState<DraftIssue[]>([]);
  const [applied, setApplied] = useState<number | null>(null);

  const read = async () => {
    setApplied(null);
    const parsed = parseDraftLines(pasted);
    // Formato sbagliato in una riga: non si applica nulla, si mostrano le righe da correggere.
    if (parsed.issues.length) {
      setPlan(null);
      setIssues(parsed.issues);
      return;
    }
    const lemmas = (await repo.search({ ...DEFAULT_SEARCH, archived: 'active' })).map(
      (i) => i.lemma,
    );
    setPlan(planDraftChanges(parsed.items, lemmas));
    setIssues([]);
  };

  const apply = async () => {
    if (!plan || plan.changes.length === 0) return;
    const n = await repo.applyDraftChanges(plan.changes);
    setApplied(n);
    setPlan(null);
    setPasted('');
  };

  const remove = async (id: string, zh: string) => {
    if (!window.confirm(t('drafts.deleteConfirm', { zh }))) return;
    await repo.setArchived(id, true);
  };

  const dateText = (iso: string) => new Date(iso).toLocaleDateString(i18n.language);

  return (
    <section>
      <div className="page-head">
        <h1>{t('drafts.title')}</h1>
        <div className="toolbar">
          <button
            type="button"
            className="icon-button drafts-add"
            aria-expanded={addOpen}
            aria-controls="drafts-add-menu"
            aria-label={t('drafts.add.open')}
            title={t('drafts.add.open')}
            onClick={() => setAddOpen((v) => !v)}
          >
            <Plus aria-hidden="true" />
          </button>
        </div>
      </div>
      {addOpen && (
        <nav
          id="drafts-add-menu"
          className="card drafts-add-menu"
          aria-label={t('drafts.add.open')}
        >
          <Link to="/archivio/nuovo" className="button button--secondary">
            {t('drafts.add.word')}
          </Link>
          <Link to="/immersione/nuovo" className="button button--secondary">
            {t('drafts.add.sentence')}
          </Link>
          <Link to="/immersione/nuovo" className="button button--secondary">
            {t('drafts.add.text')}
          </Link>
        </nav>
      )}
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
          <ol className="draft-list" aria-label={t('drafts.title')}>
            {drafts.map(({ lemma, reasons }) => (
              <li key={lemma.id} className="draft-list__item" data-testid="draft-item">
                <Link to={`/archivio/lemma/${lemma.id}`} className="draft-list__word">
                  <span className="hanzi" lang="zh-CN">
                    {lemma.simplified}
                  </span>
                  {lemma.pinyin && (
                    <span className="draft-list__pinyin">
                      <Pinyin text={lemma.pinyin} />
                    </span>
                  )}
                  {meaningText(lemma) && (
                    <span className="muted"> {meaningText(lemma)}</span>
                  )}
                </Link>
                <span className="muted draft-list__date">
                  {t('drafts.addedOn', { date: dateText(lemma.createdAt) })}
                </span>
                {reasons.map((r) => (
                  <span key={r} className="badge badge--warning">
                    {t(`drafts.reason.${r}`)}
                  </span>
                ))}
                <span className="draft-list__actions">
                  <Link
                    to={`/archivio/lemma/${lemma.id}/modifica`}
                    className="icon-button"
                    aria-label={t('drafts.edit', { zh: lemma.simplified })}
                    title={t('drafts.edit', { zh: lemma.simplified })}
                  >
                    <Pencil aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={t('drafts.delete', { zh: lemma.simplified })}
                    title={t('drafts.delete', { zh: lemma.simplified })}
                    onClick={() => void remove(lemma.id, lemma.simplified)}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="card">
        <h2>{t('drafts.copyTitle')}</h2>
        <p className="field__hint">{t('drafts.copyHint')}</p>
        <div className="toolbar">
          <button type="button" className="button" onClick={() => void copy()}>
            {t('drafts.copyAll')}
          </button>
        </div>
        {copyState && (
          <p role="status" className={copyState === 'ok' ? 'status--ok' : 'field__error'}>
            {copyState === 'ok' ? t('drafts.copied') : t('drafts.copyFailed')}
          </p>
        )}
        <details>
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
      </div>

      <div className="card">
        <label className="field__label" htmlFor="drafts-paste">
          {t('drafts.pasteTitle')}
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
          <button type="button" className="button" onClick={() => void read()}>
            {t('drafts.read')}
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
                        <tr key={`${c.zh}-${f.field}`}>
                          <th scope="row" className="hanzi" lang="zh-CN">
                            {i === 0 ? c.zh : ''}
                          </th>
                          <td>{t(`drafts.new.${c.kind}`)}</td>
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
