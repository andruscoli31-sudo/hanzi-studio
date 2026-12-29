// Contenuto del giorno dentro la sessione: prima, tra o dopo le carte. «Più tardi oggi» passa subito alle carte.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { useRepoQuery } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import { pendingToday } from '../../core/activities';
import { ActivityClosing } from './ActivityClosing';
import { ActivityRunner } from './ActivityRunner';

export function SessionActivity({
  id: first,
  cards,
  onDone,
}: {
  id: string;
  /** Ci sono ancora carte da ripassare dopo l'attività. */
  cards: boolean;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const today = useToday();
  const [id, setId] = useState(first);
  const { data: rows } = useRepoQuery((r) => r.listActivities(), [today]);
  const next = pendingToday(rows ?? [], today).find(
    (r) => r.activity.id !== id && r.progress?.laterOn !== today,
  );
  return (
    <div className="session session--activity">
      <Link className="session-activity__exit" to="/">
        {t('activities.exit')}
      </Link>
      <ActivityRunner
        key={id}
        id={id}
        onLater={onDone}
        closing={(progress) => (
          <ActivityClosing progress={progress}>
            <button type="button" className="button" onClick={onDone}>
              {cards ? t('activities.toCards') : t('activities.continue')}
              <ArrowRight aria-hidden="true" size={18} />
            </button>
            {next && (
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setId(next.activity.id)}
              >
                {t('activities.another', {
                  title: next.activity.title.zh || next.activity.title.it,
                })}
              </button>
            )}
          </ActivityClosing>
        )}
      />
    </div>
  );
}
