// Contenuto del giorno nella Home: titolo, durata, avvio e «Più tardi oggi».
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import type { ActivityProgress, TutorActivity } from '../../core/activities';

export function ActivityCard({
  activity,
  progress,
  onLater,
  more,
}: {
  activity: TutorActivity;
  progress: ActivityProgress | null;
  /** Assente se è già stata rimandata a più tardi. */
  onLater?: () => void;
  /** Quante altre attività aspettano oggi. */
  more: number;
}) {
  const { t } = useTranslation();
  const started = !!progress && (progress.step > 0 || progress.answers.length > 0);
  return (
    <section
      className="home-activity"
      aria-labelledby="home-activity-title"
      data-testid="home-activity"
    >
      <p className="home-activity__meta">
        <span>{t(`activities.kind.${activity.kind}`)}</span>
        <span>{t('activities.minutes', { count: activity.minutes })}</span>
      </p>
      <h2 id="home-activity-title" className="home-activity__zh" lang="zh-CN">
        {activity.title.zh || activity.title.it}
      </h2>
      {activity.title.zh && <p className="home-activity__it">{activity.title.it}</p>}
      <div className="home-activity__actions">
        <Link className="button" to={`/attivita/${encodeURIComponent(activity.id)}`}>
          {started ? t('activities.resume') : t('activities.start')}
          <ArrowRight aria-hidden="true" size={18} />
        </Link>
        {onLater && (
          <button type="button" className="button button--secondary" onClick={onLater}>
            {t('activities.later')}
          </button>
        )}
      </div>
      {more > 0 && (
        <p className="home-activity__more">
          <Link to="/brain?vista=contenuti">{t('activities.more', { count: more })}</Link>
        </p>
      )}
    </section>
  );
}
