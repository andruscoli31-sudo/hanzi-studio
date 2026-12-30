// Fine sessione: conteggi (carte viste, risposte corrette, tempo) e punti del giorno, senza giudizi.
import { Link } from 'react-router-dom';
import { BookOpen, Undo2 } from 'lucide-react';
import { useRepoQuery } from '../../app/DataContext';
import { useTranslation } from 'react-i18next';
import { SessionFinish } from '../pond/SessionPond';
import { SessionPoints } from '../points/SessionPoints';
import { ZhNote } from '../../app/ZhNote';

export interface SummaryStats {
  seen: number;
  correct: number;
  elapsedMs: number;
  /** Revisioni extra (ripasso infinito), contate a parte da quelle regolari. */
  extra?: number;
}

interface Props {
  stats: SummaryStats;
  canUndo: boolean;
  onUndo: () => void;
  onAgain: () => void;
  message: string;
  /** Lemmi ripassati nella sessione: servono a proporre un testo breve (fase 7a). */
  reviewedLemmaIds?: string[];
  sessionId?: string;
}

export function SessionSummary({
  stats,
  canUndo,
  onUndo,
  onAgain,
  message,
  reviewedLemmaIds = [],
  sessionId,
}: Props) {
  const { t, i18n } = useTranslation();
  const ids = reviewedLemmaIds.join(',');
  const { data: suggestion } = useRepoQuery(
    (r) => r.readingSuggestion(ids ? ids.split(',') : []),
    [ids],
  );
  const totalSeconds = Math.round(stats.elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const duration = t('study.summary.duration', { minutes, seconds });
  const today = new Date().toLocaleDateString(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const cells: { label: string; zh: string; value: number; testId: string }[] = [
    {
      label: t('study.summary.seen'),
      zh: '看过',
      value: stats.seen,
      testId: 'summary-seen',
    },
    {
      label: t('study.summary.correct'),
      zh: '答对',
      value: stats.correct,
      testId: 'summary-correct',
    },
    {
      label: t('study.summary.regular'),
      zh: '常规',
      value: stats.seen - (stats.extra ?? 0),
      testId: 'summary-regular',
    },
    {
      label: t('study.summary.extra'),
      zh: '额外',
      value: stats.extra ?? 0,
      testId: 'summary-extra',
    },
  ];
  return (
    <section className="session session--summary" aria-labelledby="summary-title">
      <header className="summary-head">
        <div>
          <p className="summary-head__kick">
            <span aria-hidden="true" lang="zh-CN">
              完 ·{' '}
            </span>
            {t('study.summary.kick')}
          </p>
          <h1 id="summary-title">{t('study.summary.title')}</h1>
          <p className="summary-head__date">
            {today} · {duration}
          </p>
        </div>
        <span className="seal summary-head__seal" aria-hidden="true" lang="zh-CN">
          完
        </span>
      </header>
      <div className="card summary-card" role="status">
        <dl className="summary-grid">
          {cells.map((c) => (
            <div key={c.testId} className="summary-grid__cell">
              <dt>{c.label}</dt>
              <dd data-testid={c.testId}>{c.value}</dd>
              <span className="summary-grid__zh" aria-hidden="true" lang="zh-CN">
                {c.zh}
              </span>
            </div>
          ))}
          <div className="summary-grid__time">
            <dt>{t('study.summary.time')}</dt>
            <dd>{duration}</dd>
          </div>
        </dl>
        <p className="muted small">{t('study.summary.correctHelp')}</p>
      </div>
      <SessionFinish />
      <SessionPoints sessionId={sessionId} />
      {suggestion && (
        <div className="card summary-reading" data-testid="reading-suggestion">
          <h2>
            {t('reader.suggestion.title')} <ZhNote text="阅读" />
          </h2>
          <p>
            {suggestion.kind === 'text'
              ? t('reader.suggestion.text', { count: suggestion.reused })
              : t('reader.suggestion.examples')}
          </p>
          <Link
            className="button button--secondary"
            to={
              suggestion.kind === 'text'
                ? `/immersione/testo/${suggestion.textId}`
                : `/immersione/frasi?l=${suggestion.lemmaIds.join(',')}`
            }
          >
            <BookOpen aria-hidden="true" size={18} /> {t('reader.suggestion.read')}
          </Link>
        </div>
      )}
      <p role="status" aria-live="polite">
        {message}
      </p>
      <div className="toolbar summary-actions">
        <Link className="button summary-actions__home" to="/">
          {t('study.summary.back')}
        </Link>
        <button type="button" className="button button--secondary" onClick={onAgain}>
          {t('study.summary.again')}
        </button>
        {canUndo && (
          <button type="button" className="button button--secondary" onClick={onUndo}>
            <Undo2 aria-hidden="true" /> {t('study.undo')}
          </button>
        )}
      </div>
    </section>
  );
}
