// Riepilogo di ciò che esce con il resoconto, con le due parti che si possono togliere: risposte ai contenuti e nota.
import { useTranslation } from 'react-i18next';
import { loadReport } from '../../app/dailyReportText';
import { useData, useRepoQuery } from '../../app/DataContext';
import { NOTE_MAX } from '../../core/dailyReport';
import type { PartsState } from './useReportParts';

export function ReportParts({ date, parts }: { date: string; parts: PartsState }) {
  const { t } = useTranslation();
  const { sync } = useData();
  const { data: r } = useRepoQuery(
    (repo) => loadReport({ repo, sync }, date, { answers: true, note: '' }),
    [date, sync],
  );
  const answers = r?.aiActivities?.reduce((n, a) => n + a.answers.length, 0) ?? 0;
  return (
    <div className="report-parts" data-testid="report-parts">
      <p className="report-parts__what">
        <b>{t('reportParts.what')}</b>{' '}
        {r
          ? `${[
              t('reportParts.words', { count: r.today.outcomes.answers }),
              t('reportParts.wrong', { count: r.today.wrongWords.length }),
              t('reportParts.confused', { count: r.confusions.today.length }),
              ...(r.points ? [t('reportParts.points', { count: r.points.total })] : []),
            ].join(', ')}. `
          : '… '}
        <span className="muted">{t('reportParts.never')}</span>
      </p>
      <label className="settings-check">
        <input
          type="checkbox"
          checked={parts.answers}
          onChange={(e) => parts.setAnswers(e.target.checked)}
        />
        {r
          ? t('reportParts.answers', { count: answers })
          : t('reportParts.answersLoading')}
      </label>
      <label className="settings-check">
        <input
          type="checkbox"
          checked={parts.withNote}
          onChange={(e) => parts.setWithNote(e.target.checked)}
        />
        {t('reportParts.note')}
      </label>
      {parts.withNote && (
        <textarea
          className="input"
          rows={2}
          maxLength={NOTE_MAX}
          aria-label={t('reportParts.note')}
          placeholder={t('reportParts.placeholder')}
          value={parts.note}
          onChange={(e) => parts.setNote(e.target.value)}
        />
      )}
    </div>
  );
}
