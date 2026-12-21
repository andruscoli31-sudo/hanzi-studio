// Anteprima di un ripristino: cosa cambia tabella per tabella, avvisi (audio senza file, righe orfane) e conferma.
import { useTranslation } from 'react-i18next';
import type { RestorePreview, TableDiff } from '../../core/archiveBackup';

/** Righe orfane elencate per intero; oltre, solo il conteggio. */
const ORPHAN_ROWS = 50;

interface Props {
  title: string;
  preview: RestorePreview;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function RestorePreviewPanel({
  title,
  preview,
  busy,
  onConfirm,
  onCancel,
}: Props) {
  const { t, i18n } = useTranslation();
  const missing = (d: TableDiff) => {
    if (!d.missing) return '0';
    if (!d.removed) return t('restore.missingKept', { missing: d.missing });
    return t('restore.missingRemoved', { missing: d.missing, removed: d.removed });
  };
  const absent = preview.tables.filter((d) => !d.inBackup);
  return (
    <div data-testid="restore-preview" role="group" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">
        {t('restore.header', {
          date: new Date(preview.exportedAt).toLocaleString(i18n.language),
          app: preview.appVersion,
          format: preview.formatVersion,
          schema: preview.schemaVersion,
        })}
      </p>
      <div className="table-wrap">
        <table className="table">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">{t('restore.col.table')}</th>
              <th scope="col">{t('restore.col.added')}</th>
              <th scope="col">{t('restore.col.present')}</th>
              <th scope="col">{t('restore.col.missing')}</th>
            </tr>
          </thead>
          <tbody>
            {preview.tables
              .filter((d) => d.inBackup)
              .map((d) => (
                <tr key={d.table} data-testid={`restore-${d.table}`}>
                  <th scope="row">{t(`restore.table.${d.table}`)}</th>
                  <td>{d.added}</td>
                  <td>{d.present}</td>
                  <td>{missing(d)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p>{t('restore.explain')}</p>
      {preview.formatVersion === 1 && (
        <p className="field__warning">{t('restore.noChecksum')}</p>
      )}
      {absent.length > 0 && (
        <p>
          {t('restore.absent', {
            tables: absent.map((d) => t(`restore.table.${d.table}`)).join(', '),
          })}
        </p>
      )}
      {preview.audioWithoutFile > 0 && (
        <p className="field__warning">
          {t('restore.audioWithoutFile', { count: preview.audioWithoutFile })}
        </p>
      )}
      {preview.orphans.length > 0 && (
        <details data-testid="restore-orphans">
          <summary className="field__warning">
            {t('restore.orphans', { count: preview.orphans.length })}
          </summary>
          <ul>
            {preview.orphans.slice(0, ORPHAN_ROWS).map((o, i) => (
              <li key={i}>
                {t(`restore.table.${o.table}`)} <code>{o.row}</code>: {o.field} →{' '}
                <code>{o.missing}</code>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="toolbar">
        <button type="button" className="button" disabled={busy} onClick={onConfirm}>
          {busy ? t('restore.running') : t('restore.confirm')}
        </button>
        <button
          type="button"
          className="button button--secondary"
          disabled={busy}
          onClick={onCancel}
        >
          {t('common.cancel')}
        </button>
      </div>
    </div>
  );
}
