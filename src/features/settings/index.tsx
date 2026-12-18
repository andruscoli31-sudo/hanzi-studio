// Schermata Impostazioni come nella vecchia app: registro con ricerca, profili e sezioni; in coda dati, backup, informazioni ed eliminazione.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAppInfo } from '../../app/appInfo';
import { useOnlineStatus } from '../../app/useOnlineStatus';
import { eseguiDiagnosticaStorage } from '../../data';
import { RegistrySettings } from './RegistrySettings';
import { LookExtras, StudyExtras, SwipeExtra, SrsReset } from './SettingsExtras';
import { StorageSection } from './StorageSection';
import { BackupSection } from './BackupSection';
import { DangerZone } from './DangerZone';
import { HskSettingsSection } from './HskSettingsSection';
import { WritingModeSection } from './WritingModeSection';
import { GoalsSettingsSection } from './GoalsSettingsSection';

type StorageState = 'idle' | 'running' | 'ok' | 'error';

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const online = useOnlineStatus();
  const info = getAppInfo();
  const [storage, setStorage] = useState<StorageState>('idle');

  const buildDate = new Date(info.buildDate).toLocaleString(i18n.language);

  async function provaStorage() {
    setStorage('running');
    setStorage((await eseguiDiagnosticaStorage()) ? 'ok' : 'error');
  }

  return (
    <section>
      <h1>{t('settings.title')}</h1>

      <RegistrySettings
        extras={{
          asp: <LookExtras />,
          rip: (
            <>
              <StudyExtras />
              <SwipeExtra />
              <GoalsSettingsSection />
              <HskSettingsSection />
              <WritingModeSection />
              <SrsReset />
            </>
          ),
        }}
      />

      <details className="settings-group">
        <summary className="settings-group__summary">
          <h2>{t('settings.groups.data')}</h2>
        </summary>
        <StorageSection />
        <BackupSection />
      </details>

      <div className="card">
        <h2>{t('settings.about.title')}</h2>
        <dl className="info-list">
          <dt>{t('settings.about.version')}</dt>
          <dd className="mono">{info.version}</dd>
          <dt>{t('settings.about.buildDate')}</dt>
          <dd className="mono">{buildDate}</dd>
          <dt>{t('settings.about.commit')}</dt>
          <dd className="mono">{info.commit}</dd>
          <dt>{t('settings.about.connection')}</dt>
          <dd>{online ? t('settings.about.online') : t('settings.about.offline')}</dd>
        </dl>
      </div>

      <div className="card">
        <h2>{t('settings.storage.title')}</h2>
        <p>{t('settings.storage.description')}</p>
        <button
          type="button"
          className="button"
          onClick={() => void provaStorage()}
          disabled={storage === 'running'}
        >
          {storage === 'running'
            ? t('settings.storage.running')
            : t('settings.storage.run')}
        </button>{' '}
        <span role="status" aria-live="polite">
          {storage === 'ok' && (
            <span className="status--ok">{t('settings.storage.ok')}</span>
          )}
          {storage === 'error' && (
            <span className="status--error">{t('settings.storage.error')}</span>
          )}
        </span>
      </div>

      <DangerZone />
    </section>
  );
}
