// Sezione "Backup remoto": login con link magico, backup manuale e automatico, elenco e ripristino.
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { errorMessage } from '../../core/errorMessage';
import { backupErrorText } from '../../app/backupError';
import { restoreWithSafetyCopy } from '../../app/safetyCopy';
import type { BackupStatus } from '../../data/backup/scheduler';
import type { RemoteBackupInfo, RemoteUser } from '../../data/backup/remote';

export function BackupSection() {
  const { t, i18n } = useTranslation();
  const { repo, backup } = useData();
  const remote = backup.remote;
  const [status, setStatus] = useState<BackupStatus>(backup.getStatus());
  const [user, setUser] = useState<RemoteUser | null>(null);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [list, setList] = useState<RemoteBackupInfo[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const date = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString(i18n.language) : '—';

  useEffect(() => backup.subscribe(setStatus), [backup]);
  useEffect(() => void repo.getDeviceId().then(setDeviceId), [repo]);
  useEffect(() => {
    if (!remote) return;
    void remote.getUser().then(setUser);
    return remote.onAuthChange(setUser);
  }, [remote]);

  useEffect(() => {
    if (!remote || !user) return;
    let alive = true;
    remote
      .list()
      .then((l) => alive && setList(l))
      .catch(() => alive && setMessage(t('backup.listError')));
    return () => {
      alive = false;
    };
  }, [remote, user, t, status.lastBackupAt]);

  if (!remote) {
    return (
      <section className="card" aria-labelledby="backup-title">
        <h2 id="backup-title">{t('backup.title')}</h2>
        <p className="field__warning" role="status">
          <strong>{t('backup.notActive')}</strong>
        </p>
        <p className="muted">{t('backup.notActiveHelp')}</p>
      </section>
    );
  }

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    setMessage('');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMessage(t('backup.invalidEmail'));
    setBusy(true);
    try {
      const redirect = `${window.location.origin}${import.meta.env.BASE_URL}impostazioni`;
      await remote.signIn(email.trim(), redirect);
      setMessage(t('backup.linkSent', { email: email.trim() }));
    } catch (e) {
      setMessage(`${t('backup.signInError')} ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const backupNow = async () => {
    setMessage('');
    try {
      await backup.backupNow();
      const after = backup.getStatus();
      if (after.state === 'idle') setMessage(t('backup.done'));
      else if (after.offline) setMessage(t('backup.queuedOffline'));
      else if (after.state === 'pending') setMessage(t('backup.queuedChanges'));
    } catch (e) {
      setMessage(`${t('backup.error')} ${errorMessage(e)}`);
    }
  };

  const restore = async (info: RemoteBackupInfo) => {
    if (
      !window.confirm(
        t('backup.confirmRestore', {
          date: date(info.createdAt),
          count: info.lemmaCount,
        }),
      )
    ) {
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      // Prima si scarica e si controlla il backup, poi copia di sicurezza locale e sostituzione.
      const { snapshot } = await repo.previewRestore(await remote.fetch(info.id));
      await restoreWithSafetyCopy(repo, snapshot, `remote:${info.id}`);
      setMessage(t('backup.restored'));
    } catch (e) {
      setMessage(`${t('backup.restoreError')} ${backupErrorText(t, e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" aria-labelledby="backup-title">
      <h2 id="backup-title">{t('backup.title')}</h2>
      {!user ? (
        <>
          <button
            type="button"
            className="button button--google"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setMessage('');
              const redirect = `${window.location.origin}${import.meta.env.BASE_URL}impostazioni`;
              remote
                .signInWithGoogle(redirect)
                .catch((e: unknown) =>
                  setMessage(`${t('backup.signInError')} ${errorMessage(e)}`),
                )
                .finally(() => setBusy(false));
            }}
          >
            {t('backup.googleSignIn')}
          </button>
        </>
      ) : null}
      {!user ? (
        <form className="form form--compact" onSubmit={(e) => void signIn(e)} noValidate>
          <p>{t('backup.signInHelp')}</p>
          <div className="field">
            <label className="field__label" htmlFor="backup-email">
              {t('backup.email')}
            </label>
            <input
              id="backup-email"
              type="email"
              className="input"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button type="submit" className="button" disabled={busy}>
            {t('backup.sendLink')}
          </button>
        </form>
      ) : (
        <>
          <p>
            {t('backup.signedInAs', { email: user.email })}{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => void remote.signOut()}
            >
              {t('backup.signOut')}
            </button>
          </p>
          <dl className="info-list">
            <dt>{t('backup.state')}</dt>
            <dd>{t(`backup.states.${status.state}`)}</dd>
            <dt>{t('backup.last')}</dt>
            <dd>{date(status.lastBackupAt)}</dd>
            {status.error && (
              <>
                <dt>{t('backup.errorDetail')}</dt>
                <dd>{status.error}</dd>
              </>
            )}
            {status.pendingSince && (
              <>
                <dt>{t('backup.pending')}</dt>
                <dd>
                  {date(status.pendingSince)}
                  {status.offline ? ` — ${t('backup.offlineQueued')}` : ''}
                </dd>
              </>
            )}
          </dl>
          <p className="muted">{t('backup.autoHelp')}</p>
          <button
            type="button"
            className="button"
            disabled={status.state === 'running'}
            onClick={() => void backupNow()}
          >
            {t('backup.now')}
          </button>

          <h3>{t('backup.listTitle')}</h3>
          {list && list.length === 0 && <p className="muted">{t('backup.listEmpty')}</p>}
          <ul className="plain-list manage-list">
            {list?.map((b) => (
              <li key={b.id}>
                <span>
                  {date(b.createdAt)} — {t('backup.lemmaCount', { count: b.lemmaCount })}{' '}
                  <span className="muted small">
                    v{b.appVersion}
                    {b.deviceId &&
                      ` · ${t(b.deviceId === deviceId ? 'backup.thisDevice' : 'backup.otherDevice')}`}
                  </span>
                </span>
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={busy}
                  onClick={() => void restore(b)}
                >
                  {t('backup.restore')}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p role="status" aria-live="polite">
        {message}
      </p>
    </section>
  );
}
