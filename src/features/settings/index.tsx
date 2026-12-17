// Schermata Impostazioni: lingua, tema, visualizzazione, memoria, backup, informazioni, diagnostica ed eliminazione.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../app/ThemeProvider';
import type { ThemePreference } from '../../app/theme';
import { getAppInfo } from '../../app/appInfo';
import { useOnlineStatus } from '../../app/useOnlineStatus';
import { LANGUAGES, setLanguage } from '../../i18n';
import type { Language } from '../../i18n';
import { eseguiDiagnosticaStorage } from '../../data';
import { usePreferences } from '../../app/PreferencesProvider';
import { FONT_SIZES } from '../../app/preferences';
import { StorageSection } from './StorageSection';
import { BackupSection } from './BackupSection';
import { DangerZone } from './DangerZone';
import { StudySettingsSection } from './StudySettingsSection';
import { HskSettingsSection } from './HskSettingsSection';
import { GoalsSettingsSection } from './GoalsSettingsSection';
import { ProfilesSection } from './ProfilesSection';

const THEMES: ThemePreference[] = ['system', 'light', 'dark'];

type StorageState = 'idle' | 'running' | 'ok' | 'error';

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { preference, setPreference } = useTheme();
  const { showPinyin, setShowPinyin, fontSize, setFontSize } = usePreferences();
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
      <details className="settings-group" open>
        <summary className="settings-group__summary">
          <h2>{t('settings.groups.look')}</h2>
        </summary>

        <fieldset className="card">
          <legend className="field__label">{t('settings.language.title')}</legend>
          <div className="segmented">
            {LANGUAGES.map((lang: Language) => (
              <label key={lang}>
                <input
                  type="radio"
                  name="lingua"
                  value={lang}
                  checked={i18n.language === lang}
                  onChange={() => void setLanguage(lang)}
                />
                {t(`settings.language.${lang}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="card">
          <legend className="field__label">{t('settings.theme.title')}</legend>
          <div className="segmented">
            {THEMES.map((th) => (
              <label key={th}>
                <input
                  type="radio"
                  name="tema"
                  value={th}
                  checked={preference === th}
                  onChange={() => setPreference(th)}
                />
                {t(`settings.theme.${th}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="card">
          <legend className="field__label">{t('settings.fontSize.title')}</legend>
          <div className="segmented">
            {FONT_SIZES.map((size) => (
              <label key={size}>
                <input
                  type="radio"
                  name="dimensione"
                  value={size}
                  checked={fontSize === size}
                  onChange={() => setFontSize(size)}
                />
                {t(`settings.fontSize.${size}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="card">
          <legend className="field__label">{t('pinyin.label')}</legend>
          <div className="segmented">
            <label>
              <input
                type="radio"
                name="pinyin"
                checked={showPinyin}
                onChange={() => setShowPinyin(true)}
              />
              {t('settings.pinyin.visible')}
            </label>
            <label>
              <input
                type="radio"
                name="pinyin"
                checked={!showPinyin}
                onChange={() => setShowPinyin(false)}
              />
              {t('settings.pinyin.hidden')}
            </label>
          </div>
          <p className="field__hint">{t('settings.pinyin.hint')}</p>
        </fieldset>
      </details>

      <details className="settings-group" open>
        <summary className="settings-group__summary">
          <h2>{t('settings.groups.study')}</h2>
        </summary>
        <ProfilesSection />
        <StudySettingsSection />
        <GoalsSettingsSection />
        <HskSettingsSection />
      </details>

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
