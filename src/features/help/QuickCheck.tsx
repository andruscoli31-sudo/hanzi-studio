// Controllo rapido: l'app guarda da sola se memoria, dati, voce, rete e versione sono a posto e propone il rimedio.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react';
import { getAppInfo } from '../../app/appInfo';
import { useData } from '../../app/DataContext';
import { useVoiceStatus } from '../../app/speech';
import { useOnlineStatus } from '../../app/useOnlineStatus';
import { eseguiDiagnosticaStorage } from '../../data';
import { SETTING_LAST_EXPORT } from '../../data/dexieRepository';
import { SETTING_LAST_BACKUP } from '../../data/backup/scheduler';
import { getStorageStatus, requestPersistentStorage } from '../../data/storage';
import { checkForUpdate } from './update';
import type { UpdateState } from './update';

type State = 'wait' | 'ok' | 'warn';
/** Una copia più vecchia di così conta come mancante. */
const COPY_DAYS = 14;

export function QuickCheck() {
  const { t } = useTranslation();
  const { repo } = useData();
  const online = useOnlineStatus();
  const voice = useVoiceStatus();
  const [memory, setMemory] = useState<State>('wait');
  const [kept, setKept] = useState<State>('wait');
  const [copy, setCopy] = useState<State>('wait');
  const [denied, setDenied] = useState(false);
  const [update, setUpdate] = useState<UpdateState | 'idle' | 'wait'>('idle');

  useEffect(() => {
    let alive = true;
    const put = (set: (s: State) => void) => (ok: boolean) =>
      alive && set(ok ? 'ok' : 'warn');
    void eseguiDiagnosticaStorage().then(put(setMemory));
    void getStorageStatus().then((s) => put(setKept)(s.persisted));
    void Promise.all(
      [SETTING_LAST_EXPORT, SETTING_LAST_BACKUP].map((k) => repo.getSetting<string>(k)),
    ).then((dates) =>
      put(setCopy)(
        dates.some((d) => d && Date.now() - Date.parse(d) < COPY_DAYS * 86_400_000),
      ),
    );
    return () => {
      alive = false;
    };
  }, [repo]);

  const row = (key: string, state: State, action?: ReactNode) => (
    <li className="help-check" data-state={state} data-check={key} key={key}>
      {state === 'wait' ? (
        <LoaderCircle aria-hidden="true" size={20} />
      ) : state === 'ok' ? (
        <CircleCheck aria-hidden="true" size={20} />
      ) : (
        <CircleAlert aria-hidden="true" size={20} />
      )}
      <span>{t(`help.check.${key}.${state}`)}</span>
      {state === 'warn' && action}
    </li>
  );

  return (
    <section aria-labelledby="help-check">
      <h2 id="help-check" className="help__group">
        {t('help.check.title')}
      </h2>
      <ul className="help-checks" data-testid="quick-check">
        {row(
          'memory',
          memory,
          <Link to="/aiuto/soluzioni#memoria">{t('help.check.how')}</Link>,
        )}
        {row(
          'copy',
          copy,
          <Link to="/archivio/import-export">{t('help.check.copy.action')}</Link>,
        )}
        {row(
          'kept',
          kept,
          <button
            type="button"
            className="link-button"
            onClick={() =>
              void requestPersistentStorage().then((ok) => {
                setKept(ok ? 'ok' : 'warn');
                setDenied(!ok);
              })
            }
          >
            {t('help.check.kept.action')}
          </button>,
        )}
        {denied && kept === 'warn' && (
          <li className="muted small" role="status">
            {t('help.check.kept.denied')}
          </li>
        )}
        {row(
          'voice',
          voice === 'loading' ? 'wait' : voice === 'ready' ? 'ok' : 'warn',
          <Link to="/aiuto/soluzioni#voce">{t('help.check.how')}</Link>,
        )}
        {row('online', online ? 'ok' : 'warn')}
        <li className="help-check" data-state="ok" data-check="version">
          <CircleCheck aria-hidden="true" size={20} />
          <span role="status">
            {t('help.check.version', { version: getAppInfo().version })}
            {update !== 'idle' && ` ${t(`help.check.update.${update}`)}`}
          </span>
          {(update === 'idle' || update === 'failed') && (
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setUpdate('wait');
                void checkForUpdate().then(setUpdate);
              }}
            >
              {t('help.check.update.action')}
            </button>
          )}
        </li>
      </ul>
    </section>
  );
}
