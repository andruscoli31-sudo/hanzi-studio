// Bozze, come nella vecchia app: aggiunta di parole, copia per l'AI con scelta dei contenuti, elenco con selezione e segno «inviata», lettura della risposta con anteprima.
import { EmptyScene } from '../../app/Quiet';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Pencil, Trash2 } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { copyText } from '../../app/clipboard';
import { DEFAULT_SEARCH } from '../../core/search';
import { listDrafts, parseDraftLines, planDraftChanges } from '../../core/drafts';
import type { DraftIssue, DraftPlan } from '../../core/drafts';
import { cleanHanzi, isValidHanzi } from '../../core/hanzi';
import { meaningText } from '../../core/lemmaText';
import type { Lemma } from '../../core/model';
import { CatalogCompletion } from './CatalogCompletion';
import { ArrivalsSection } from '../bridge/ArrivalsSection';
import { InteractiveLink } from '../bridge/InteractiveLink';

export const SETTING_DRAFTS_PROMPT = 'drafts.prompt';
/** Data dell'ultimo invio per parola: id → ISO. Impostazione locale, non nel backup dei dati. */
export const SETTING_DRAFTS_SENT = 'drafts.sent';

type CopyMode = 'all' | 'sel' | 'new';
type Sent = Record<string, string>;

/** Una riga del messaggio per l'AI: caratteri ; pinyin ; traduzione (come nella vecchia app). */
function draftLine(lemma: Lemma): string {
  return [lemma.simplified.trim(), lemma.pinyin.trim(), meaningText(lemma).trim()]
    .filter(Boolean)
    .join(' ; ');
}

function issueText(t: TFunction, issue: DraftIssue): string {
  return t(`drafts.issue.${issue.code}`, {
    line: issue.line,
    detail: issue.detail ?? '',
  });
}

export function DraftsPage() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const [params] = useSearchParams();
  const { data: items } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, archived: 'active' }),
    [],
  );
  const drafts = useMemo(() => listDrafts((items ?? []).map((i) => i.lemma)), [items]);

  const [prompt, setPrompt] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent>({});
  useEffect(() => {
    let alive = true;
    void Promise.all([
      repo.getSetting<string>(SETTING_DRAFTS_PROMPT),
      repo.getSetting<Sent>(SETTING_DRAFTS_SENT),
    ]).then(([savedPrompt, savedSent]) => {
      if (!alive) return;
      setPrompt(savedPrompt ?? '');
      setSent(savedSent ?? {});
    });
    return () => {
      alive = false;
    };
  }, [repo]);
  const [completable, setCompletable] = useState(false);
  const noMeaning = drafts.some((d) => d.reasons.includes('noMeaning'));
  // Dopo la conferma il riquadro resta, per mostrare l'esito, anche se le bozze sono finite.
  if (noMeaning && !completable) setCompletable(true);
  const promptText =
    prompt === null || prompt === '' ? t('drafts.defaultPrompt') : prompt;

  const saveSent = (next: Sent) => {
    setSent(next);
    void repo.setSetting(SETTING_DRAFTS_SENT, next);
  };

  const [mode, setMode] = useState<CopyMode>('all');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState('');

  const picked = useMemo(() => {
    if (mode === 'sel') return drafts.filter((d) => selected[d.lemma.id]);
    if (mode === 'new') return drafts.filter((d) => !sent[d.lemma.id]);
    return drafts;
  }, [drafts, mode, selected, sent]);

  const copy = async () => {
    if (picked.length === 0) {
      setStatus(mode === 'sel' ? t('drafts.v.noneSelected') : t('drafts.v.noneToCopy'));
      return;
    }
    const message = [promptText, '', ...picked.map((d) => draftLine(d.lemma))].join('\n');
    const ok = await copyText(message);
    if (!ok) {
      setStatus(t('drafts.copyFailed'));
      return;
    }
    const now = new Date().toISOString();
    const next = { ...sent };
    picked.forEach((d) => (next[d.lemma.id] = now));
    saveSent(next);
    setStatus(t('drafts.v.copied', { count: picked.length }));
  };

  const unsent = (id?: string) => {
    if (!id) return saveSent({});
    const next = { ...sent };
    delete next[id];
    saveSent(next);
  };

  const [word, setWord] = useState('');
  const addWord = async () => {
    const zh = cleanHanzi(word);
    if (!isValidHanzi(zh)) {
      setStatus(t('drafts.v.needChinese'));
      return;
    }
    const all = await repo.search({ ...DEFAULT_SEARCH, archived: 'all' });
    if (all.some((i) => i.lemma.simplified === zh)) {
      setStatus(t('drafts.v.alreadyThere', { zh }));
      return;
    }
    await repo.createLemma({
      simplified: zh,
      pinyin: '',
      meaningsIt: [],
      meaningsEn: [],
      partOfSpeech: null,
      hskLevel: null,
      notes: '',
      categoryId: null,
      tags: [],
    });
    setWord('');
    setStatus(t('drafts.v.added', { zh }));
  };

  const [pasted, setPasted] = useState('');
  const [plan, setPlan] = useState<DraftPlan | null>(null);
  const [issues, setIssues] = useState<DraftIssue[]>([]);
  const [applied, setApplied] = useState<number | null>(null);

  const read = async () => {
    setApplied(null);
    const parsed = parseDraftLines(pasted);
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

  const shortDate = (iso: string) =>
    new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });
  const fullDate = (iso: string) =>
    new Date(iso).toLocaleString(i18n.language, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <section className="bozze-vecchia">
      <h1 className="sr-only">
        {t('drafts.title')} {drafts.length}
      </h1>
      <div className="bozze-head">
        <p className="bozze-count">{drafts.length}</p>
        <p className="bozze-head__label" aria-hidden="true">
          <b>{t('drafts.v.headLabel')}</b>
          <span>{t('drafts.v.headSub')}</span>
        </p>
        <span className="seal bozze-head__seal" data-seal="稿" aria-hidden="true" />
      </div>
      <ArrivalsSection focus={params.get('vista') === 'arrivi'} />

      <p className="muted">{t('drafts.v.intro')}</p>

      <div className="box bozze-add">
        <input
          className="input"
          value={word}
          placeholder={t('drafts.v.addPlaceholder')}
          aria-label={t('drafts.v.addPlaceholder')}
          onChange={(e) => setWord(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void addWord();
          }}
        />
        <button type="button" onClick={() => void addWord()}>
          {t('drafts.v.addButton')}
        </button>
      </div>

      <div className="bozze-vecchia__copy">
        <button
          type="button"
          className="button button bozze-vecchia__copy-all"
          onClick={() => void copy()}
        >
          {t('drafts.copyAll')}
        </button>
        <select
          aria-label={t('drafts.v.copyWhat')}
          className="bozze-vecchia__mode"
          value={mode}
          onChange={(e) => setMode(e.target.value as CopyMode)}
        >
          <option value="all">{t('drafts.v.modeAll')}</option>
          <option value="sel">{t('drafts.v.modeSel')}</option>
          <option value="new">{t('drafts.v.modeNew')}</option>
        </select>
      </div>
      {status && (
        <p role="status" className="muted">
          {status}
        </p>
      )}
      {Object.keys(sent).length > 0 && (
        <button
          type="button"
          className="button button--secondary"
          onClick={() => unsent()}
        >
          {t('drafts.v.unsentAll')}
        </button>
      )}

      {completable && <CatalogCompletion />}

      <div className="box bozze-list">
        {items === undefined ? (
          <p>{t('drafts.loading')}</p>
        ) : drafts.length === 0 ? (
          <EmptyScene>
            <p className="muted">{t('drafts.v.empty')}</p>
          </EmptyScene>
        ) : (
          drafts.map(({ lemma, reasons }) => (
            <div key={lemma.id} className="item" data-testid="draft-item">
              <input
                type="checkbox"
                aria-label={t('drafts.v.select')}
                checked={!!selected[lemma.id]}
                onChange={(e) =>
                  setSelected({ ...selected, [lemma.id]: e.target.checked })
                }
              />
              <span className="hanzi bozze-vecchia__zh" lang="zh-CN">
                {lemma.simplified}
              </span>
              <span className="bozze-vecchia__text">
                <small>
                  {lemma.pinyin || (
                    <span className="bozze-miss">{t('drafts.v.noPinyin')}</span>
                  )}
                  <br />
                  {meaningText(lemma) || (
                    <span className="bozze-miss">{t('drafts.v.noMeaning')}</span>
                  )}
                  <br />
                  <span className="muted">
                    {reasons.map((r) => t(`drafts.reason.${r}`)).join(' · ')}
                    {` · ${t('drafts.v.createdOn', { date: fullDate(lemma.createdAt) })}`}
                  </span>
                </small>
              </span>
              {sent[lemma.id] && (
                <span className="badge">
                  {t('drafts.v.sent', { date: shortDate(sent[lemma.id]) })}{' '}
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={t('drafts.v.unsentOne')}
                    onClick={() => unsent(lemma.id)}
                  >
                    ✕
                  </button>
                </span>
              )}
              <InteractiveLink zh={lemma.simplified} variant="icon" />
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
            </div>
          ))
        )}
      </div>

      <div className="box bozze-paste">
        <b>{t('drafts.pasteTitle')}</b>
        <textarea
          aria-label={t('drafts.pasteTitle')}
          rows={5}
          value={pasted}
          placeholder="学生;xuésheng;HSK1;studente. 我是学生。"
          onChange={(e) => {
            setPasted(e.target.value);
            setPlan(null);
            setIssues([]);
            setApplied(null);
          }}
        />
        <button type="button" onClick={() => void read()}>
          {t('drafts.v.read')}
        </button>

        {issues.length > 0 && (
          <div role="alert" data-testid="drafts-issues">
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
          <div className="bozze-vecchia__preview" data-testid="drafts-preview">
            <b>{t('drafts.previewTitle')}</b>
            <p>
              <small>
                {t('drafts.v.previewCounts', {
                  changes: plan.changes.length,
                  unchanged: plan.unchanged,
                })}
              </small>
            </p>
            {plan.changes.length > 0 && (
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
                <div className="bozze-vecchia__buttons">
                  <button
                    type="button"
                    className="button button"
                    onClick={() => void apply()}
                  >
                    {t('drafts.v.confirm')}
                  </button>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => setPlan(null)}
                  >
                    {t('drafts.v.cancel')}
                  </button>
                </div>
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
