// Fine di un'attività: risposte giuste, tempo e pulsanti per proseguire.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActivityProgress } from '../../core/activities';

export function ActivityClosing({
  progress,
  children,
}: {
  progress: ActivityProgress;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const right = progress.answers.filter((a) => a.correct).length;
  const minutes = Math.max(1, Math.round(progress.ms / 60_000));
  return (
    <section className="act-end" data-testid="activity-done">
      <p className="act-end__seal" lang="zh-CN" aria-hidden="true">
        读完
      </p>
      <h1>{t('activities.done')}</h1>
      <p className="act-end__facts">
        {progress.answers.length > 0 &&
          `${t('activities.score', { right, total: progress.answers.length })} `}
        {t('activities.time', { count: minutes })}
      </p>
      <div className="toolbar">{children}</div>
    </section>
  );
}
