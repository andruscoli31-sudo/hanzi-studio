// Cronologia del lemma: elenco degli eventi immutabili (creazione, modifiche, import, archiviazione).
import { ZhNote } from '../../app/ZhNote';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import type { ArchiveEvent } from '../../core/model';

function changedFields(e: ArchiveEvent): string[] {
  const p = e.payload as { changes?: Record<string, unknown> } | null;
  return p?.changes ? Object.keys(p.changes) : [];
}

export function HistorySection({ lemmaId }: { lemmaId: string }) {
  const { t, i18n } = useTranslation();
  const { data: events } = useRepoQuery((r) => r.listEvents(lemmaId), [lemmaId]);
  return (
    <section className="card" aria-labelledby="history-title">
      <h2 id="history-title">
        {t('history.title')} <ZhNote text="记录" />
      </h2>
      <ol className="history">
        {events?.map((e) => {
          const fields = changedFields(e);
          return (
            <li key={e.id}>
              <time dateTime={e.createdAt} className="muted small">
                {new Date(e.createdAt).toLocaleString(i18n.language)}
              </time>{' '}
              <strong>{t(`history.type.${e.type}`)}</strong>
              {fields.length > 0 && (
                <span className="muted">
                  {' '}
                  —{' '}
                  {fields
                    .map((f) => t(`history.field.${f}`, { defaultValue: f }))
                    .join(', ')}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
