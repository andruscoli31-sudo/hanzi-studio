// Schermata Impostazioni come nella vecchia app: registro con ricerca, profili e sezioni; in coda dati, backup, informazioni ed eliminazione.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Database, Info } from 'lucide-react';
import { getAppInfo } from '../../app/appInfo';
import { RELEASE_NOTES } from '../../app/releaseNotes';
import { useOnlineStatus } from '../../app/useOnlineStatus';
import { eseguiDiagnosticaStorage } from '../../data';
import { RegistrySettings } from './RegistrySettings';
import { LookExtras, StudyExtras, SwipeExtra, SrsReset } from './SettingsExtras';
import { StorageSection } from './StorageSection';
import { BackupSection } from './BackupSection';
import { DangerZone } from './DangerZone';
import { HskSettingsSection } from './HskSettingsSection';
import { WritingModeSection } from './WritingModeSection';
import { LicensesSection } from './LicensesSection';
import { GoalsSettingsSection } from './GoalsSettingsSection';

/** Blocco con titolo dentro una sezione: separa i gruppi di impostazioni che stavano tutti insieme. */
function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="settings-block">
      <h4 className="settings-block__title">{title}</h4>
      {children}
    </div>
  );
}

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
      <h1 className="sr-only">{t('settings.title')}</h1>

      <RegistrySettings
        extras={{
          asp: (
            <Block title={t('settings.blocks.look')}>
              <LookExtras />
            </Block>
          ),
          rip: (
            <>
              <Block title={t('settings.blocks.study')}>
                <StudyExtras />
                <SwipeExtra />
              </Block>
              <Block title={t('settings.blocks.goals')}>
                <GoalsSettingsSection />
                <HskSettingsSection />
              </Block>
              <Block title={t('settings.blocks.writing')}>
                <WritingModeSection />
              </Block>
              <Block title={t('settings.blocks.reset')}>
                <SrsReset />
              </Block>
            </>
          ),
        }}
      />

      <details className="settings-section settings-group" data-tone="teal">
        <summary className="settings-section__summary">
          <span className="settings-section__icon" aria-hidden="true">
            <Database size={20} />
          </span>
          <span className="settings-section__title">{t('settings.groups.data')}</span>
          <ChevronDown
            aria-hidden="true"
            size={20}
            className="settings-section__chevron"
          />
        </summary>
        <div className="settings-section__body">
          <Block title={t('settings.blocks.storage')}>
            <StorageSection />
          </Block>
          <Block title={t('settings.blocks.backup')}>
            <BackupSection />
          </Block>
        </div>
      </details>

      <details className="settings-section settings-group" data-tone="violet">
        <summary className="settings-section__summary">
          <span className="settings-section__icon" aria-hidden="true">
            <Info size={20} />
          </span>
          <span className="settings-section__title">{t('settings.about.title')}</span>
          <ChevronDown
            aria-hidden="true"
            size={20}
            className="settings-section__chevron"
          />
        </summary>
        <div className="settings-section__body">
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
            {RELEASE_NOTES.version === info.version && (
              <section className="settings-about-notes" aria-labelledby="whats-new">
                <h3 id="whats-new">{t('settings.about.whatsNew')}</h3>
                <ul>
                  {(i18n.language === 'en' ? RELEASE_NOTES.en : RELEASE_NOTES.it).map(
                    (n) => (
                      <li key={n}>{n}</li>
                    ),
                  )}
                </ul>
              </section>
            )}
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
        </div>
      </details>

      <LicensesSection />

      <DangerZone />
    </section>
  );
}
