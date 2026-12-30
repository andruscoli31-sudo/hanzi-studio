// Contenuti da un'AI in due passi: copia le istruzioni, incolla (o apri) la risposta. Controllo facoltativo, errori spiegati.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ClipboardCopy, ClipboardPaste, FileUp } from 'lucide-react';
import { copyText, copyTextWhenReady } from '../../app/clipboard';
import { prepareReport } from '../../app/dailyReportText';
import { useData, useRepoQuery } from '../../app/DataContext';
import { ReportParts } from '../tutor/ReportParts';
import { useReportParts } from '../tutor/useReportParts';
import { useToday } from '../../app/useToday';
import { EVENING, activityCharacters } from '../../core/activities';
import { messageForAi, readTutorImport } from '../../core/activityImport';
import type { PlannedActivity, Problem, TutorImport } from '../../core/activityImport';
import { addDays, dayDate } from '../../core/day';
import { errorMessage } from '../../core/errorMessage';
import { TUTOR_LENGTHS, buildTutorPrompt } from '../../core/tutorPrompt';
import type { TutorLength } from '../../core/tutorPrompt';

const RECENT_TITLES = 12;

interface Done {
  planned: PlannedActivity[];
  otherSaved: number;
  skippedWords: string[];
}

export function AddContentPage() {
  const { t } = useTranslation();
  return (
    <section className="add-content">
      <h1>{t('tutorImport.title')}</h1>
      <p className="muted">{t('tutorImport.intro')}</p>
      <Instructions />
      <Answer />
    </section>
  );
}

function Instructions() {
  const { t } = useTranslation();
  const { repo, sync } = useData();
  const today = useToday();
  const { data: rows } = useRepoQuery((r) => r.listActivities(), [today]);
  const [tomorrow, setTomorrow] = useState(() => new Date().getHours() >= EVENING);
  const [length, setLength] = useState<TutorLength>('normal');
  const [withReport, setWithReport] = useState(true);
  const parts = useReportParts(today);
  const [note, setNote] = useState('');
  const [text, setText] = useState('');

  const prepare = async () =>
    buildTutorPrompt({
      day: tomorrow ? addDays(today, 1) : today,
      length,
      recentTitles: (rows ?? [])
        .slice(0, RECENT_TITLES)
        .map((r) => r.activity.title.it || r.activity.title.zh),
      ...(withReport
        ? { report: await prepareReport({ repo, sync }, today, parts.include) }
        : {}),
    });

  const copy = async () => {
    setNote('');
    try {
      const prompt = prepare();
      const ok = await copyTextWhenReady(prompt);
      setText(await prompt);
      setNote(t(ok ? 'tutorImport.copied' : 'tutorReport.copyError'));
    } catch (e) {
      setNote(t('tutorReport.error', { message: errorMessage(e) }));
    }
  };

  return (
    <section className="card" aria-labelledby="tutor-ask">
      <h2 id="tutor-ask">{t('tutorImport.step1')}</h2>
      <div className="add-content__choices">
        <fieldset>
          <legend>{t('tutorImport.when')}</legend>
          <div className="segmented">
            {[false, true].map((v) => (
              <label key={String(v)}>
                <input
                  type="radio"
                  name="giorno"
                  checked={tomorrow === v}
                  onChange={() => setTomorrow(v)}
                />
                {t(v ? 'tutorImport.tomorrow' : 'tutorImport.today')}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>{t('tutorImport.length')}</legend>
          <div className="segmented">
            {TUTOR_LENGTHS.map((v) => (
              <label key={v}>
                <input
                  type="radio"
                  name="lunghezza"
                  checked={length === v}
                  onChange={() => setLength(v)}
                />
                {t(`tutorImport.lengths.${v}`)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <label className="settings-check">
        <input
          type="checkbox"
          checked={withReport}
          onChange={(e) => setWithReport(e.target.checked)}
        />
        {t('tutorImport.withReport')}
      </label>
      {withReport && <ReportParts date={today} parts={parts} />}
      <button type="button" className="button" onClick={() => void copy()}>
        <ClipboardCopy aria-hidden="true" size={18} /> {t('tutorImport.copy')}
      </button>
      <p role="status" className="status--ok">
        {note}
      </p>
      {text && (
        <details>
          <summary>{t('tutorImport.readPrompt')}</summary>
          <textarea
            className="input"
            aria-label={t('tutorImport.readPrompt')}
            readOnly
            rows={12}
            value={text}
          />
        </details>
      )}
    </section>
  );
}

function Answer() {
  const { t } = useTranslation();
  const { repo } = useData();
  const [text, setText] = useState('');
  const [checked, setChecked] = useState<TutorImport | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = (value: string) => {
    setText(value);
    setChecked(null);
    setDone(null);
    setError('');
  };
  const add = async (source: string) => {
    const read = readTutorImport(source);
    setChecked(read);
    setDone(null);
    if (!read.activities.length && !read.items.accepted.length) return;
    setBusy(true);
    try {
      const planned = await repo.importActivities(read.activities);
      const others = read.items.accepted.length
        ? await repo.importAiItems(read.items.accepted)
        : { saved: 0, skippedWords: [] };
      setDone({ planned, otherSaved: others.saved, skippedWords: others.skippedWords });
      if (!read.problems.length) setText('');
    } catch (e) {
      setError(t('study.errorSave', { message: errorMessage(e) }));
    } finally {
      setBusy(false);
    }
  };
  const paste = async () => {
    try {
      change(await navigator.clipboard.readText());
    } catch {
      setError(t('tutorImport.pasteBlocked'));
    }
  };

  return (
    <section className="card" aria-labelledby="tutor-answer">
      <h2 id="tutor-answer">{t('tutorImport.step2')}</h2>
      <div className="toolbar">
        {typeof navigator.clipboard?.readText === 'function' && (
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void paste()}
          >
            <ClipboardPaste aria-hidden="true" size={18} /> {t('tutorImport.paste')}
          </button>
        )}
        <label className="button button--secondary add-content__file">
          <FileUp aria-hidden="true" size={18} /> {t('tutorImport.file')}
          <input
            type="file"
            className="sr-only"
            accept=".json,.txt,.md,application/json,text/plain,text/markdown"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void file.text().then(change);
            }}
          />
        </label>
      </div>
      <label className="field">
        <span className="field__label">{t('tutorImport.answer')}</span>
        <textarea
          className="input"
          rows={7}
          value={text}
          spellCheck={false}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <div className="toolbar">
        <button
          type="button"
          className="button"
          disabled={!text.trim() || busy}
          onClick={() => void add(text)}
        >
          {t('tutorImport.add')}
        </button>
        <button
          type="button"
          className="button button--secondary"
          disabled={!text.trim() || busy}
          onClick={() => {
            setDone(null);
            setChecked(readTutorImport(text));
          }}
        >
          {t('tutorImport.check')}
        </button>
      </div>
      {error && (
        <p role="alert" className="field__error">
          {error}
        </p>
      )}
      {done && <Result done={done} />}
      {checked && !done && <Preview read={checked} />}
      {checked && checked.problems.length > 0 && (
        <Problems problems={checked.problems} partial={!!done} />
      )}
    </section>
  );
}

function Result({ done }: { done: Done }) {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const today = useToday();
  const [moved, setMoved] = useState<Record<string, string>>({});
  const dayName = (day: string) =>
    day === today
      ? t('tutorImport.today')
      : day === addDays(today, 1)
        ? t('tutorImport.tomorrow')
        : dayDate(day).toLocaleDateString(i18n.language, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          });
  return (
    <div className="add-content__done" role="status" data-testid="import-done">
      {done.planned.map(({ outcome, activity: a }) => {
        const day = moved[a.id] ?? a.day ?? today;
        const other = day === today ? addDays(today, 1) : today;
        return (
          <article key={a.id}>
            <p className="add-content__outcome">
              {t(`tutorImport.outcome.${outcome}`, { day: dayName(day).toLowerCase() })}
            </p>
            <h3 lang="zh-CN">{a.title.zh || a.title.it}</h3>
            {a.title.zh && <p>{a.title.it}</p>}
            <div className="toolbar">
              <Link
                className="button button--secondary"
                to={`/attivita/${encodeURIComponent(a.id)}`}
              >
                {t('tutorImport.open')}
              </Link>
              <button
                type="button"
                className="act__later"
                onClick={() =>
                  void repo
                    .moveActivity(a.id, other)
                    .then(() => setMoved((m) => ({ ...m, [a.id]: other })))
                }
              >
                {t('tutorImport.move', { day: dayName(other).toLowerCase() })}
              </button>
            </div>
          </article>
        );
      })}
      {done.otherSaved > 0 && (
        <p>
          {t('aiImport.saved', { count: done.otherSaved })}{' '}
          <Link to="/brain?vista=contenuti">{t('aiImport.backToBrain')}</Link>
        </p>
      )}
      {done.skippedWords.length > 0 && (
        <p>{t('aiImport.skipped', { words: done.skippedWords.join(', ') })}</p>
      )}
    </div>
  );
}

function Preview({ read }: { read: TutorImport }) {
  const { t } = useTranslation();
  if (!read.activities.length && !read.items.accepted.length) return null;
  return (
    <div className="add-content__preview" data-testid="import-preview">
      <h3>{t('tutorImport.ready')}</h3>
      <ul className="contents__list">
        {read.activities.map((a) => (
          <li key={a.id}>
            <details>
              <summary>
                <span className="contents__zh" lang="zh-CN">
                  {a.title.zh || a.title.it}
                </span>
                <span className="contents__it">{a.title.zh ? a.title.it : ''}</span>
                <span className="contents__meta">
                  {[
                    t(`activities.kind.${a.kind}`),
                    t('tutorImport.characters', { count: activityCharacters(a) }),
                    t('tutorImport.questions', { count: a.questions.length }),
                  ].join(', ')}
                </span>
              </summary>
              <p lang="zh-CN">
                {[...a.lines, ...(a.formula?.examples ?? [])].map((l) => l.zh).join('')}
              </p>
            </details>
          </li>
        ))}
        {Object.entries(read.items.counts).map(([section, n]) => (
          <li key={section}>
            {t(`materials.section.${section}`, { defaultValue: section })}: {n}
          </li>
        ))}
      </ul>
      {read.repairs.includes('closed') && (
        <p className="field__hint">{t('tutorImport.closedHint')}</p>
      )}
    </div>
  );
}

/** Problemi mostrati per intero; gli altri restano nel messaggio per l'AI. */
const SHOWN = 6;

function Problems({
  problems,
  partial,
}: {
  problems: readonly Problem[];
  partial: boolean;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<boolean | null>(null);
  const message = messageForAi(problems);
  return (
    <div className="add-content__problems" role="alert" data-testid="import-problems">
      <h3>{t(partial ? 'tutorImport.someWrong' : 'tutorImport.wrong')}</h3>
      <ul>
        {problems.slice(0, SHOWN).map((p, i) => (
          <li key={i}>
            {p.activity && <b>{p.activity.title || `#${p.activity.index}`}: </b>}
            {t(`tutorImport.problem.${p.code}`, {
              n: p.n,
              reason:
                p.code === 'item'
                  ? t(`aiImport.reason.${p.detail}`, { defaultValue: p.detail })
                  : '',
            })}
          </li>
        ))}
      </ul>
      {problems.length > SHOWN && (
        <p>{t('tutorImport.moreProblems', { count: problems.length - SHOWN })}</p>
      )}
      <p>{t('tutorImport.sendBack')}</p>
      <button
        type="button"
        className="button"
        onClick={() => void copyText(message).then(setCopied)}
      >
        <ClipboardCopy aria-hidden="true" size={18} /> {t('tutorImport.copyMessage')}
      </button>
      {copied !== null && (
        <p role="status">
          {t(copied ? 'tutorImport.messageCopied' : 'tutorReport.copyError')}
        </p>
      )}
      <details>
        <summary>{t('tutorImport.readMessage')}</summary>
        <pre className="brain-prompt">{message}</pre>
      </details>
    </div>
  );
}
