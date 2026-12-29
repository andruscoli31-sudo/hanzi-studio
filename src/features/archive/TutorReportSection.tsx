// Resoconto per il tutor: scelta del giorno, file Markdown da scaricare e copia negli appunti dello stesso testo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ClipboardCopy, Download } from 'lucide-react';
import { getAppInfo } from '../../app/appInfo';
import { copyTextWhenReady } from '../../app/clipboard';
import { useData } from '../../app/DataContext';
import { downloadText } from '../../app/download';
import { spokenListeningReady } from '../../app/speech';
import { loadStudySettings } from '../../app/useStudySettings';
import { REPORT_TIME_ZONE, buildDailyReport, dayKeyIn } from '../../core/dailyReport';
import { reportFileName, reportMarkdown } from '../../core/dailyReportMarkdown';
import { errorMessage } from '../../core/errorMessage';

const reportToday = () => dayKeyIn(REPORT_TIME_ZONE)(new Date());

export function TutorReportSection() {
  const { t } = useTranslation();
  const { repo, sync } = useData();
  /** Vuoto = oggi: se l'app resta aperta oltre mezzanotte il giorno segue. */
  const [chosen, setChosen] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const today = reportToday();
  const date = chosen || today;

  const prepare = async (): Promise<string> => {
    const [data, settings] = await Promise.all([
      repo.loadDailyReportData(),
      loadStudySettings(repo),
    ]);
    const syntheticVoice = await spokenListeningReady(settings);
    const { version, commit } = getAppInfo();
    return reportMarkdown(
      buildDailyReport(
        { ...data, syntheticVoice },
        {
          date,
          timeZone: REPORT_TIME_ZONE,
          now: new Date(),
          app: { version, commit },
          settings,
          syncPhase: sync.getStatus().phase,
        },
      ),
    );
  };

  const run = async (deliver: (report: Promise<string>) => Promise<boolean>) => {
    setBusy(true);
    setNote(t('tutorReport.busy'));
    setError('');
    try {
      const report = prepare();
      const [ok, ready] = await Promise.all([deliver(report), report]);
      setText(ready);
      return ok;
    } catch (e) {
      setNote('');
      setError(t('tutorReport.error', { message: errorMessage(e) }));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    const ok = await run(async (report) => {
      downloadText(reportFileName(date), await report, 'text/markdown');
      return true;
    });
    if (ok) setNote(t('tutorReport.downloaded'));
  };
  const copy = async () => {
    const ok = await run(copyTextWhenReady);
    if (ok) setNote(t('tutorReport.copied'));
    else if (ok === false) {
      setNote('');
      setError(t('tutorReport.copyError'));
    }
  };

  return (
    <section className="card" aria-labelledby="tutor-report-title">
      <h2 id="tutor-report-title">{t('tutorReport.title')}</h2>
      <p>{t('tutorReport.hint')}</p>
      <div className="field">
        <label className="field__label" htmlFor="tutor-report-date">
          {t('tutorReport.date')}
        </label>
        <input
          id="tutor-report-date"
          type="date"
          className="input"
          value={date}
          max={today}
          disabled={busy}
          onChange={(e) => {
            const value = e.target.value;
            setChosen(value && value < today ? value : '');
            setText('');
            setNote('');
          }}
        />
        <p className="field__hint">
          {t('tutorReport.timeZone', { zone: REPORT_TIME_ZONE })}
          {date !== today && ` ${t('tutorReport.pastHint')}`}
        </p>
      </div>
      <div className="toolbar">
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => void download()}
        >
          <Download aria-hidden="true" size={18} /> {t('tutorReport.download')}
        </button>
        <button
          type="button"
          className="button button--secondary"
          disabled={busy}
          onClick={() => void copy()}
        >
          <ClipboardCopy aria-hidden="true" size={18} /> {t('tutorReport.copy')}
        </button>
      </div>
      <p role="status" aria-live="polite" className="status--ok">
        {note}
      </p>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      {text && (
        <details>
          <summary>{t('tutorReport.preview')}</summary>
          <textarea
            className="input"
            aria-label={t('tutorReport.preview')}
            readOnly
            rows={14}
            value={text}
          />
        </details>
      )}
    </section>
  );
}
