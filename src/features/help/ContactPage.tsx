// Un messaggio per noi: apre l'app di posta con oggetto e dati tecnici. L'app non invia nulla da sola.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Copy, Mail } from 'lucide-react';
import { getAppInfo } from '../../app/appInfo';
import { copyText } from '../../app/clipboard';
import {
  SUPPORT_EMAIL,
  deviceInfo,
  isContactKind,
  mailBody,
  mailLink,
  mailSubject,
} from '../../core/support';
import { CONTACT_LOOK } from './contacts';
import { HelpHead } from './HelpParts';

/** Se dopo questo tempo la pagina è ancora davanti, probabilmente manca un'app di posta. */
const MAIL_WAIT_MS = 1800;

export function ContactPage() {
  const { kind } = useParams();
  return isContactKind(kind) ? (
    <Contact key={kind} kind={kind} />
  ) : (
    <Navigate to="/aiuto" replace />
  );
}

function Contact({ kind }: { kind: keyof typeof CONTACT_LOOK }) {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const [noMail, setNoMail] = useState(false);
  const [copied, setCopied] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const { icon: Icon, tint } = CONTACT_LOOK[kind];

  useEffect(() => {
    const left = () => window.clearTimeout(timer.current);
    window.addEventListener('blur', left);
    document.addEventListener('visibilitychange', left);
    return () => {
      left();
      window.removeEventListener('blur', left);
      document.removeEventListener('visibilitychange', left);
    };
  }, []);

  const device = deviceInfo(navigator.userAgent, navigator.maxTouchPoints);
  const installed = window.matchMedia?.('(display-mode: standalone)').matches;
  const word = params.get('parola');
  const rows: [string, string][] = [
    ...(word ? [[t('help.data.word'), word] as [string, string]] : []),
    [t('help.data.version'), `${getAppInfo().version} (${getAppInfo().commit})`],
    [t('help.data.system'), device.system],
    ...(device.model ? [[t('help.data.model'), device.model] as [string, string]] : []),
    [t('help.data.browser'), device.browser],
    [t('help.data.installed'), t(installed ? 'help.data.yes' : 'help.data.no')],
    [t('help.data.language'), i18n.language],
  ];
  const subject = mailSubject(t(`help.contact.${kind}.label`));

  return (
    <section className="help" style={{ '--tint': tint } as CSSProperties}>
      <HelpHead title={t(`help.contact.${kind}.title`)} back="/aiuto" />
      <p className="help-lead">
        <Icon aria-hidden="true" size={26} />
        <span>{t(`help.contact.${kind}.text`)}</span>
      </p>
      {kind === 'problema' && (
        <p>
          {t('help.contact.first')}{' '}
          <Link to="/aiuto/soluzioni">{t('help.solutions.title')}</Link>
        </p>
      )}
      {kind === 'domanda' && (
        <p>
          {t('help.contact.first')} <Link to="/aiuto/domande">{t('help.faq.title')}</Link>
        </p>
      )}
      <a
        className="button help__send"
        href={mailLink(subject, mailBody(rows))}
        onClick={() => {
          setNoMail(false);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setNoMail(true), MAIL_WAIT_MS);
        }}
      >
        <Mail aria-hidden="true" size={20} /> {t('help.contact.write')}
      </a>
      <p className="muted small">{t('help.contact.attach')}</p>

      <div className="help-address" role={noMail ? 'alert' : undefined}>
        <p>{noMail ? t('help.contact.noMail', { subject }) : t('help.contact.other')}</p>
        <p className="help-address__line">
          <b>{SUPPORT_EMAIL}</b>
          <button
            type="button"
            className="button button--secondary"
            onClick={() =>
              void copyText(SUPPORT_EMAIL).then((ok) =>
                setCopied(t(ok ? 'help.contact.copied' : 'archive.copyFailed')),
              )
            }
          >
            <Copy aria-hidden="true" size={16} /> {t('help.contact.copy')}
          </button>
        </p>
        <p role="status">{copied}</p>
      </div>

      <h2 className="help__group">{t('help.data.title')}</h2>
      <dl className="info-list" data-testid="support-data">
        {rows.map(([k, v]) => (
          <div key={k} className="help-data">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="muted small">{t('help.data.hint')}</p>
    </section>
  );
}
