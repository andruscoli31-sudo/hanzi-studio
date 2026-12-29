// Home: il contenuto dell'AI di oggi, oppure l'invito a prepararne uno.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import { addDays } from '../../core/day';
import { EVENING, pendingToday } from '../../core/activities';
import { ActivityCard } from './ActivityCard';

export function TodayContent() {
  const { t } = useTranslation();
  const { repo } = useData();
  const today = useToday();
  const { data: rows } = useRepoQuery((r) => r.listActivities(), [today]);
  if (!rows) return null;
  const [first, ...others] = pendingToday(rows, today);
  if (first)
    return (
      <ActivityCard
        activity={first.activity}
        progress={first.progress}
        more={others.length}
        onLater={
          first.progress?.laterOn === today
            ? undefined
            : () => void repo.postponeActivity(first.activity.id)
        }
      />
    );
  const tomorrow = rows.find(
    (r) => r.shelf === 'coming' && r.activity.day === addDays(today, 1),
  );
  const evening = new Date().getHours() >= EVENING;
  const missed = rows.filter((r) => r.shelf === 'missed').length;
  return (
    <p className="home-content" data-testid="home-content">
      <Link to="/contenuti/aggiungi">
        <b>{t(evening ? 'activities.prepareTomorrow' : 'activities.prepare')}</b>
        <span>
          {tomorrow
            ? t('activities.readyTomorrow', {
                title: tomorrow.activity.title.zh || tomorrow.activity.title.it,
              })
            : t('activities.prepareHint')}
        </span>
        <ArrowRight aria-hidden="true" size={20} />
      </Link>
      {rows.length > 0 && (
        <Link to="/contenuti" className="home-content__archive">
          {missed ? t('activities.missed', { count: missed }) : t('activities.archive')}
        </Link>
      )}
    </p>
  );
}
