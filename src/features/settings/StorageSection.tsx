// Sezione "Memoria del dispositivo": stato della memoria persistente e spazio usato, con richiesta manuale.
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBytes } from '../../app/download';
import { getStorageStatus, requestPersistentStorage } from '../../data/storage';
import type { StorageStatus } from '../../data/storage';

export function StorageSection() {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [denied, setDenied] = useState(false);
  const refresh = useCallback(() => void getStorageStatus().then(setStatus), []);
  useEffect(refresh, [refresh]);

  const request = async () => {
    const ok = await requestPersistentStorage();
    setDenied(!ok);
    refresh();
  };

  return (
    <section className="card" aria-labelledby="storage-title">
      <h2 id="storage-title">{t('storage.title')}</h2>
      {status && !status.supported && <p>{t('storage.unsupported')}</p>}
      {status?.supported && (
        <>
          <p className={status.persisted ? 'status--ok' : 'field__warning'} role="status">
            {status.persisted ? t('storage.persisted') : t('storage.notPersisted')}
          </p>
          {!status.persisted && <p className="muted">{t('storage.notPersistedHelp')}</p>}
          {status.usage !== null && (
            <p>
              {t('storage.usage', {
                usage: formatBytes(status.usage, i18n.language),
                quota: status.quota ? formatBytes(status.quota, i18n.language) : '—',
              })}
            </p>
          )}
          {!status.persisted && (
            <button
              type="button"
              className="button button--secondary"
              onClick={() => void request()}
            >
              {t('storage.request')}
            </button>
          )}
          {denied && !status.persisted && <p className="muted">{t('storage.denied')}</p>}
        </>
      )}
    </section>
  );
}
