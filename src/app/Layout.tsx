// Shell dell'app: intestazione (pinyin, impostazioni), navigazione (barra in basso o laterale) e contenuto.
import { NavLink, Link, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Settings, Languages } from 'lucide-react';
import { AREAS } from './areas';
import { UpdatePrompt } from './UpdatePrompt';
import { BackupReminder } from './BackupReminder';
import { usePreferences } from './PreferencesProvider';

interface LayoutProps {
  /** Se vero nasconde la navigazione (per gli esercizi). Predisposto, non ancora usato. */
  immersive?: boolean;
}

export function Layout({ immersive = false }: LayoutProps) {
  const { t } = useTranslation();
  const { showPinyin, setShowPinyin } = usePreferences();
  return (
    <div className={`shell${immersive ? ' shell--immersive' : ''}`}>
      <a className="skip-link" href="#contenuto">
        {t('app.skipToContent')}
      </a>
      <header className="shell__header">
        <Link to="/" className="shell__brand">
          {t('app.name')}
        </Link>
        <div className="shell__tools">
          <button
            type="button"
            className="icon-button pinyin-toggle"
            aria-pressed={showPinyin}
            onClick={() => setShowPinyin(!showPinyin)}
            title={showPinyin ? t('pinyin.hide') : t('pinyin.show')}
          >
            <Languages aria-hidden="true" />
            <span className="pinyin-toggle__label">{t('pinyin.label')}</span>
          </button>
          <Link
            to="/impostazioni"
            className="icon-button"
            aria-label={t('nav.settings')}
            title={t('nav.settings')}
          >
            <Settings aria-hidden="true" />
          </Link>
        </div>
      </header>
      {!immersive && (
        <nav className="nav" aria-label={t('nav.label')}>
          <ul className="nav__list">
            {AREAS.map(({ path, key, icon: Icon }) => (
              <li key={path}>
                <NavLink to={path} end={path === '/'} className="nav__link">
                  <Icon aria-hidden="true" />
                  <span>{t(`nav.${key}`)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <main id="contenuto" className="shell__main" tabIndex={-1}>
        <BackupReminder />
        <Outlet />
      </main>
      <UpdatePrompt />
    </div>
  );
}
