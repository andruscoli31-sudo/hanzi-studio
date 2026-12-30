// Rete di sicurezza: se una pagina va in errore, al posto dello schermo bianco spiega che cosa fare e permette di scriverci.
import { Component } from 'react';
import type { ReactNode } from 'react';
import i18n from '../i18n';
import {
  SUPPORT_EMAIL,
  deviceInfo,
  mailBody,
  mailLink,
  mailSubject,
} from '../core/support';
import { getAppInfo } from './appInfo';

interface Props {
  children: ReactNode;
  /** Quando cambia (per esempio la pagina) si riprova a disegnare. */
  resetKey?: string;
}
interface State {
  error: Error | null;
  resetKey?: string;
}

export class CrashGuard extends Component<Props, State> {
  state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.resetKey
      ? null
      : { error: null, resetKey: props.resetKey };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const t = i18n.t.bind(i18n);
    const device = deviceInfo(navigator.userAgent, navigator.maxTouchPoints);
    // Solo la pagina e l'errore del programma: mai parole, testi o altri contenuti dell'archivio.
    const rows: [string, string][] = [
      [t('help.data.error'), `${error.name}: ${error.message}`.slice(0, 300)],
      [t('help.data.page'), window.location.pathname],
      [t('help.data.version'), `${getAppInfo().version} (${getAppInfo().commit})`],
      [t('help.data.system'), device.system],
      [t('help.data.browser'), device.browser],
    ];
    const subject = mailSubject(t('help.contact.problema.label'));
    return (
      <section className="crash" role="alert">
        <h1>{t('help.crash.title')}</h1>
        <p>{t('help.crash.text')}</p>
        <div className="toolbar">
          <button
            type="button"
            className="button"
            onClick={() => window.location.reload()}
          >
            {t('help.crash.reload')}
          </button>
          <a className="button button--secondary" href={import.meta.env.BASE_URL}>
            {t('help.crash.home')}
          </a>
          <a
            className="button button--secondary"
            href={mailLink(subject, mailBody(rows))}
          >
            {t('help.contact.problema.title')}
          </a>
        </div>
        <p className="muted small">
          {t('help.contact.other')} {SUPPORT_EMAIL}
        </p>
        <details>
          <summary>{t('help.data.title')}</summary>
          <pre className="crash__data">
            {rows.map(([k, v]) => `${k}: ${v}`).join('\n')}
          </pre>
        </details>
      </section>
    );
  }
}
