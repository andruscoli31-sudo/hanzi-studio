// Fine sessione: solo conteggi (carte viste, risposte corrette, tempo), senza punteggi né giudizi.
import { Link } from 'react-router-dom';
import { BookOpen, Undo2 } from 'lucide-react';
import { useRepoQuery } from '../../app/DataContext';
import { useTranslation } from 'react-i18next';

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
}

export function SessionSummary({
  stats,
  canUndo,
  onUndo,
  onAgain,
  message,
  reviewedLemmaIds = [],
}: Props) {
  const { t } = useTranslation();
  const ids = reviewedLemmaIds.join(',');
  const { data: suggestion } = useRepoQuery(
    (r) => r.readingSuggestion(ids ? ids.split(',') : []),
    [ids],
  );
  const totalSeconds = Math.round(stats.elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return (
    <section className="session session--summary" aria-labelledby="summary-title">
      <h1 id="summary-title">{t('study.summary.title')}</h1>
      <div className="card" role="status">
        <dl className="info-list">
          <dt>{t('study.summary.seen')}</dt>
          <dd data-testid="summary-seen">{stats.seen}</dd>
          <dt>{t('study.summary.correct')}</dt>
          <dd data-testid="summary-correct">{stats.correct}</dd>
          <dt>{t('study.summary.regular')}</dt>
          <dd data-testid="summary-regular">{stats.seen - (stats.extra ?? 0)}</dd>
          <dt>{t('study.summary.extra')}</dt>
          <dd data-testid="summary-extra">{stats.extra ?? 0}</dd>
          <dt>{t('study.summary.time')}</dt>
          <dd>{t('study.summary.duration', { minutes, seconds })}</dd>
        </dl>
        <p className="muted small">{t('study.summary.correctHelp')}</p>
      </div>
      {suggestion && (
        <div className="card" data-testid="reading-suggestion">
          <h2>{t('reader.suggestion.title')}</h2>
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
      <div className="toolbar">
        <Link className="button" to="/">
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
