// Banner discreto "Scarica un backup del tuo archivio", ogni 7 giorni se non c'è stato un export.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { shouldShowBackupReminder } from '../core/reminder';
import { SETTING_FIRST_USE, SETTING_LAST_EXPORT } from '../data/dexieRepository';
import { useData } from './DataContext';

export const SETTING_REMINDER_DISMISSED = 'reminder.dismissedAt';

export function BackupReminder() {
  const { t } = useTranslation();
  const { repo } = useData();
  const [show, setShow] = useState(false);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      const [firstUseAt, lastExportAt, dismissedAt] = await Promise.all([
        repo.getSetting<string>(SETTING_FIRST_USE),
        repo.getSetting<string>(SETTING_LAST_EXPORT),
        repo.getSetting<string>(SETTING_REMINDER_DISMISSED),
      ]);
      if (!alive) return;
      setShow(
        shouldShowBackupReminder(new Date(), {
          firstUseAt: firstUseAt ?? null,
          lastExportAt: lastExportAt ?? null,
          dismissedAt: dismissedAt ?? null,
        }),
      );
    };
    void check();
    const unsubscribe = repo.subscribe(() => void check());
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [repo]);

  if (!show) return null;
  const dismiss = async () => {
    await repo.setSetting(SETTING_REMINDER_DISMISSED, new Date().toISOString());
    setShow(false);
  };
  return (
    <div className="banner" role="region" aria-label={t('reminder.label')}>
      <span>{t('reminder.text')}</span>
      <span className="banner__actions">
        <Link
          className="button"
          to="/archivio/import-export"
          onClick={() => setShow(false)}
        >
          {t('reminder.action')}
        </Link>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => void dismiss()}
        >
          {t('reminder.dismiss')}
        </button>
      </span>
    </div>
  );
}
