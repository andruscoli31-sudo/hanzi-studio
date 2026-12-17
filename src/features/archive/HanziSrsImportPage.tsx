// Import dal backup JSON di Hanzi SRS (vecchia app) in tre passi: scelta del file, anteprima senza scritture, conferma.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, Upload } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { downloadText, fileStamp } from '../../app/download';
import { makeSafetyCopy } from '../../app/safetyCopy';
import { setTheme } from '../../app/theme';
import { errorMessage } from '../../core/errorMessage';
import { parseHanziSrsBackup } from '../../core/hanziSrs';
import type {
  HanziSrsBackup,
  HanziSrsPlan,
  ImportIssue,
  IssueKind,
  ParseError,
} from '../../core/hanziSrs';
import type { Competency } from '../../core/model';

/** Esempi mostrati per ogni tipo di problema (l'elenco completo è nel riepilogo scaricabile). */
const SAMPLES = 8;
const CHOICES = ['recognition', 'recall', 'none'] as const;
type Choice = (typeof CHOICES)[number];

function choiceOf(c: Competency | null): Choice {
  return c === 'recognition' || c === 'recall' ? c : 'none';
}

function IssueSample({ issue }: { issue: ImportIssue }) {
  const { t } = useTranslation();
  return (
    <li>
      {issue.zh ? (
        <>
          <span className="hanzi" lang="zh-CN">
            {issue.zh}
          </span>{' '}
          <span className="pinyin" lang="zh-Latn-pinyin">
            {issue.py || t('legacy.noPinyin')}
          </span>
        </>
      ) : (
        <code>{issue.legacyId}</code>
      )}
      {issue.detail && <span className="muted"> · {issue.detail}</span>}
    </li>
  );
}

export function HanziSrsImportPage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const [fileName, setFileName] = useState('');
  const [backup, setBackup] = useState<HanziSrsBackup | null>(null);
  const [plan, setPlan] = useState<HanziSrsPlan | null>(null);
  const [choice, setChoice] = useState<Choice>('none');
  const [done, setDone] = useState<HanziSrsPlan | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const parseErrorText = (e: ParseError) =>
    e.code === 'missingKeys' || e.code === 'wrongType'
      ? t(`legacy.error.${e.code}`, { keys: e.keys.join(', ') })
      : t(`legacy.error.${e.code}`);

  const onFile = async (file: File | undefined) => {
    setBackup(null);
    setPlan(null);
    setDone(null);
    setError('');
    if (!file) return;
    setFileName(file.name);
    try {
      // Tutto avviene nel browser: il file non lascia il dispositivo.
      const parsed = parseHanziSrsBackup(await file.text());
      if (!parsed.ok) {
        setError(parseErrorText(parsed.error));
        return;
      }
      const preview = await repo.previewHanziSrsImport(parsed.backup);
      setBackup(parsed.backup);
      setChoice(choiceOf(preview.competency.used));
      setPlan(preview);
    } catch (e) {
      setError(t('legacy.error.read', { message: errorMessage(e) }));
    }
  };

  const changeChoice = async (next: Choice) => {
    if (!backup) return;
    setChoice(next);
    setPlan(await repo.previewHanziSrsImport(backup, next === 'none' ? null : next));
  };

  const confirm = async () => {
    if (!backup) return;
    setBusy(true);
    setError('');
    try {
      await makeSafetyCopy(repo);
      const result = await repo.applyHanziSrsImport(
        backup,
        choice === 'none' ? null : choice,
      );
      if (result.theme) setTheme(result.theme);
      setDone(result);
      setPlan(null);
      setBackup(null);
    } catch (e) {
      setError(t('legacy.error.apply', { message: errorMessage(e) }));
    } finally {
      setBusy(false);
    }
  };

  const downloadReport = (p: HanziSrsPlan) =>
    downloadText(
      `hanzi-studio_riepilogo-import-hanzi-srs_${fileStamp()}.json`,
      JSON.stringify(
        {
          counts: p.counts,
          competency: p.competency,
          kinds: p.kinds,
          grades: p.grades,
          settings: p.settings,
          notMigrated: p.notMigrated,
          issues: p.issues,
        },
        null,
        2,
      ),
      'application/json',
    );

  const countsList = (p: HanziSrsPlan) => (
    <dl className="info-list legacy-counts" data-testid="legacy-counts">
      <dt>{t('legacy.count.lemmasNew')}</dt>
      <dd data-testid="legacy-lemmas-new">{p.counts.lemmasNew}</dd>
      <dt>{t('legacy.count.lemmasExisting')}</dt>
      <dd data-testid="legacy-lemmas-existing">{p.counts.lemmasExisting}</dd>
      <dt>{t('legacy.count.lemmasMatchedByForm')}</dt>
      <dd>{p.counts.lemmasMatchedByForm}</dd>
      <dt>{t('legacy.count.lemmasIncomplete')}</dt>
      <dd data-testid="legacy-lemmas-incomplete">{p.counts.lemmasIncomplete}</dd>
      <dt>{t('legacy.count.examples')}</dt>
      <dd data-testid="legacy-examples">
        {t('legacy.newAndExisting', {
          count: p.counts.examplesNew,
          existing: p.counts.examplesExisting,
        })}
      </dd>
      <dt>{t('legacy.count.states')}</dt>
      <dd data-testid="legacy-states">
        {t('legacy.newAndExisting', {
          count: p.counts.statesNew,
          existing: p.counts.statesExisting,
        })}
      </dd>
      <dt>{t('legacy.count.reviews')}</dt>
      <dd data-testid="legacy-reviews">
        {t('legacy.newAndExisting', {
          count: p.counts.reviewsNew,
          existing: p.counts.reviewsExisting,
        })}
      </dd>
      <dt>{t('legacy.count.longTexts')}</dt>
      <dd data-testid="legacy-long-texts">{p.counts.longTexts}</dd>
    </dl>
  );

  const issueGroups = (issues: ImportIssue[]) => {
    const byKind = new Map<IssueKind, ImportIssue[]>();
    for (const i of issues) {
      const list = byKind.get(i.kind);
      if (list) list.push(i);
      else byKind.set(i.kind, [i]);
    }
    return [...byKind.entries()];
  };

  return (
    <section>
      <p>
        <Link to="/archivio/import-export">← {t('io.title')}</Link>
      </p>
      <h1>{t('legacy.title')}</h1>

      <section className="card" aria-labelledby="legacy-file-title">
        <h2 id="legacy-file-title">{t('legacy.step1')}</h2>
        <p>{t('legacy.intro')}</p>
        <p className="muted small">{t('legacy.privacy')}</p>
        <div className="field">
          <label className="field__label" htmlFor="legacy-file">
            <Upload aria-hidden="true" size={18} /> {t('legacy.chooseFile')}
          </label>
          <input
            id="legacy-file"
            type="file"
            accept=".json,application/json"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </div>
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
      </section>

      {plan && (
        <section className="card" aria-labelledby="legacy-preview-title">
          <h2 id="legacy-preview-title">{t('legacy.step2', { file: fileName })}</h2>
          <p className="muted">{t('legacy.previewHint')}</p>

          <fieldset className="field">
            <legend className="field__label">{t('legacy.competency.title')}</legend>
            <p className="muted small" data-testid="legacy-competency-reason">
              {t(`legacy.competency.reason.${plan.competency.reason}`)}
            </p>
            {CHOICES.map((c) => (
              <label key={c} className="checkbox">
                <input
                  type="radio"
                  name="legacy-competency"
                  value={c}
                  checked={choice === c}
                  onChange={() => void changeChoice(c)}
                />{' '}
                {t(`legacy.competency.choice.${c}`)}
              </label>
            ))}
          </fieldset>

          <h3>{t('legacy.summary')}</h3>
          {countsList(plan)}

          <h3>{t('legacy.notMigrated.title')}</h3>
          <ul className="plain-list" data-testid="legacy-not-migrated">
            {Object.entries(plan.notMigrated.sections).map(([key, count]) => (
              <li key={key}>
                {t(`legacy.notMigrated.section.${key}`)}: {count}
              </li>
            ))}
            <li>
              {t('legacy.notMigrated.longTexts')}: {plan.counts.longTexts}
            </li>
            <li>
              {t('legacy.notMigrated.settings')}:{' '}
              {plan.notMigrated.settingKeys.length
                ? plan.notMigrated.settingKeys.join(', ')
                : '—'}
            </li>
            {Object.keys(plan.settings).length > 0 && (
              <li>
                {t('legacy.notMigrated.recorded', {
                  keys: Object.keys(plan.settings).join(', '),
                })}
              </li>
            )}
            {plan.notMigrated.malformed > 0 && (
              <li>
                {t('legacy.notMigrated.malformed')}: {plan.notMigrated.malformed}
              </li>
            )}
          </ul>

          <h3>{t('legacy.log.title')}</h3>
          <p className="small">
            {t('legacy.log.kinds')}:{' '}
            <span data-testid="legacy-kinds">
              {Object.entries(plan.kinds)
                .map(([k, v]) => `${k} (${v})`)
                .join(', ') || '—'}
            </span>
            <br />
            {t('legacy.log.grades')}:{' '}
            {Object.entries(plan.grades)
              .map(([k, v]) => `${k} (${v})`)
              .join(', ') || '—'}
          </p>

          <h3>
            {t('legacy.issues.title')} ({plan.issues.length})
          </h3>
          {plan.issues.length === 0 ? (
            <p>{t('legacy.issues.none')}</p>
          ) : (
            <ul className="plain-list legacy-issues" data-testid="legacy-issues">
              {issueGroups(plan.issues).map(([kind, list]) => (
                <li key={kind} data-kind={kind}>
                  <strong>
                    {t(`legacy.issue.${kind}`)}: {list.length}
                  </strong>
                  <ul>
                    {list.slice(0, SAMPLES).map((issue, i) => (
                      <IssueSample key={`${issue.legacyId}-${i}`} issue={issue} />
                    ))}
                    {list.length > SAMPLES && (
                      <li className="muted">
                        {t('legacy.issues.more', { count: list.length - SAMPLES })}
                      </li>
                    )}
                  </ul>
                </li>
              ))}
            </ul>
          )}

          <p className="muted small">{t('legacy.safetyHint')}</p>
          <div className="toolbar">
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => void confirm()}
            >
              {t('legacy.confirm')}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => downloadReport(plan)}
            >
              <Download aria-hidden="true" size={18} /> {t('legacy.downloadReport')}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => {
                setPlan(null);
                setBackup(null);
              }}
            >
              {t('common.cancel')}
            </button>
          </div>
        </section>
      )}

      {done && (
        <section className="card" role="status" aria-labelledby="legacy-done-title">
          <h2 id="legacy-done-title">{t('legacy.done')}</h2>
          {countsList(done)}
          {done.issues.length > 0 && (
            <p className="muted">
              {t('legacy.doneIssues', { count: done.issues.length })}
            </p>
          )}
          <div className="toolbar">
            <Link className="button" to="/archivio">
              {t('nav.archive')}
            </Link>
            <Link className="button button--secondary" to="/statistiche">
              {t('nav.stats')}
            </Link>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => downloadReport(done)}
            >
              <Download aria-hidden="true" size={18} /> {t('legacy.downloadReport')}
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
