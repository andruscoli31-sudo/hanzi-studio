// Schermata Impostazioni: lingua, tema, informazioni sull'app e diagnostica di archiviazione.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../app/ThemeProvider';
import type { ThemePreference } from '../../app/theme';
import { getAppInfo } from '../../app/appInfo';
import { useOnlineStatus } from '../../app/useOnlineStatus';
import { LANGUAGES, setLanguage } from '../../i18n';
import type { Language } from '../../i18n';
import { eseguiDiagnosticaStorage } from '../../data';

const THEMES: ThemePreference[] = ['system', 'light', 'dark'];

type StorageState = 'idle' | 'running' | 'ok' | 'error';

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { preference, setPreference } = useTheme();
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
    </section>
  );
}
