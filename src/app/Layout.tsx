// Shell dell'app: intestazione (pinyin, impostazioni), navigazione (barra in basso o laterale) e contenuto.
import { NavLink, Link, Outlet, useLocation, useMatch } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Settings, Languages, Moon, Sun } from 'lucide-react';
import type { CSSProperties } from 'react';
import { AREAS } from './areas';
import { CrashGuard } from './CrashGuard';
import { useStartDay } from './useStartDay';
import { UpdatePrompt } from './UpdatePrompt';
import { BackupReminder } from './BackupReminder';
import { useTheme } from './ThemeProvider';
import { usePreferences } from './PreferencesProvider';
import { SelectionDraft } from './SelectionDraft';
import { WordTapProvider } from './WordTapProvider';
import { PondKeeper } from '../features/pond/PondKeeper';
import { ReturnBar } from '../features/bridge/ReturnBar';

interface LayoutProps {
  /** Se vero nasconde la navigazione. Si attiva comunque da solo durante la sessione di ripasso. */
  immersive?: boolean;
}

export function Layout({ immersive: forced = false }: LayoutProps) {
  const { t } = useTranslation();
  useStartDay();
  const { pathname } = useLocation();
  // Modalità immersiva: durante gli esercizi la barra di navigazione sparisce (meno distrazioni).
  const inSession = useMatch('/allenamento/sessione') !== null;
  const immersive = forced || inSession;
  const { showPinyin, setShowPinyin } = usePreferences();
  const { preference, setPreference } = useTheme();
  // Modalità effettiva: con «sistema» si segue il sistema operativo.
  const systemDark =
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const dark = preference === 'dark' || (preference === 'system' && systemDark);
  const section = useSectionTitle();
  return (
    <WordTapProvider>
      <div className={`shell${immersive ? ' shell--immersive' : ''}`}>
        <SelectionDraft />
        <PondKeeper />
        <a className="skip-link" href="#contenuto">
          {t('app.skipToContent')}
        </a>
        <header className="shell__header">
          <div className="shell__title" style={section.style}>
            <Link to="/" className="shell__brand">
              <span
                className="seal seal--2x2 shell__seal"
                data-seal="汉字"
                aria-hidden="true"
                lang="zh-CN"
              />
              <span className="shell__name">{section.title}</span>
            </Link>
          </div>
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
            <button
              type="button"
              className="icon-button theme-toggle"
              aria-pressed={dark}
              onClick={() => setPreference(dark ? 'light' : 'dark')}
              aria-label={dark ? t('shellTheme.toLight') : t('shellTheme.toDark')}
              title={dark ? t('shellTheme.toLight') : t('shellTheme.toDark')}
            >
              {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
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
                  <NavLink
                    to={path}
                    end={path === '/'}
                    className={`nav__link nav__link--${key}`}
                  >
                    <span className="nav__icon">
                      <Icon aria-hidden="true" />
                    </span>
                    <span className="nav__label">{t(`nav.${key}`)}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <main id="contenuto" className="shell__main" tabIndex={-1}>
          <ReturnBar />
          {!immersive && <BackupReminder />}
          <CrashGuard resetKey={pathname}>
            <Outlet />
          </CrashGuard>
        </main>
        <UpdatePrompt />
      </div>
    </WordTapProvider>
  );
}

/** Titolo della sezione corrente nell'intestazione, con la barra del colore della sezione. */
function useSectionTitle(): { title: string; style: CSSProperties } {
  const { t } = useTranslation();
  const home = useMatch('/');
  const train = useMatch('/allenamento/*');
  const archive = useMatch('/archivio/*');
  const stats = useMatch('/statistiche/*');
  const settings = useMatch('/impostazioni/*');
  const drafts = useMatch('/bozze');
  const help = useMatch('/aiuto/*');
  const pond = useMatch('/stagno');
  const immersion = useMatch('/immersione/*');
  const brainDeep = useMatch('/brain/*');
  const brainHome = useMatch('/brain');
  const brain = brainDeep ?? brainHome;
  const make = (title: string, color: string) => ({
    title,
    style: { '--sec-title': color } as CSSProperties,
  });
  if (home) return make(t('nav.home'), 'var(--color-accent)');
  if (train) return make(t('nav.train'), 'var(--sec-train)');
  if (archive) return make(t('nav.archive'), 'var(--sec-dict)');
  if (stats) return make(t('nav.stats'), 'var(--sec-stats)');
  if (settings) return make(t('nav.settings'), 'var(--sec-settings)');
  if (pond) return make(t('pond.title'), 'var(--jade)');
  if (help) return make(t('help.nav'), 'var(--sec-settings)');
  if (drafts) return make(t('nav.drafts'), 'var(--sec-drafts)');
  if (immersion) return make(t('nav.immersion'), 'var(--sec-dict)');
  if (brain) return make(t('ai.title'), 'var(--color-accent)');
  return make(t('app.name'), 'var(--color-accent)');
}
