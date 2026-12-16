// Avviso discreto "Nuova versione disponibile": l'aggiornamento parte solo se l'utente lo chiede.
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useTranslation } from 'react-i18next';

export function UpdatePrompt() {
  const { t } = useTranslation();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <div className="toast" role="status">
      <span>{t('update.available')}</span>
      <span>
        <button
          type="button"
          className="button"
          onClick={() => void updateServiceWorker(true)}
        >
          {t('update.reload')}
        </button>{' '}
        <button
          type="button"
          className="button button--secondary"
          onClick={() => setNeedRefresh(false)}
        >
          {t('update.dismiss')}
        </button>
      </span>
    </div>
  );
}
