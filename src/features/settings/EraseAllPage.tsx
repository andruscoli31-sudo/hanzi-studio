// «Elimina tutto»: che cosa si perde, con i numeri veri, un'attesa obbligata per leggere, tre conferme e una parola da scrivere.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, OctagonAlert } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { downloadText, fileStamp } from '../../app/download';
import { errorMessage } from '../../core/errorMessage';
import { eraseEverything, StillSignedInError } from '../../data/eraseAll';

/** Tempo minimo di lettura. Scorre solo con la pagina davanti agli occhi. */
const READ_SECONDS = 30;
const ACKS = ['ackAll', 'ackCopies', 'ackUndo'] as const;

function useReadingTime(): number {
  const [left, setLeft] = useState(READ_SECONDS);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setLeft((n) => Math.max(0, n - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return left;
}

export function EraseAllPage() {
  const { t, i18n } = useTranslation();
  const services = useData();
  const { repo, backup } = services;
  const left = useReadingTime();
  const { data } = useRepoQuery(async (r) => {
    const [summary, pond, user] = await Promise.all([
      r.eraseSummary(),
      r.pond.state(),
      backup.remote?.getUser().catch(() => null) ?? null,
    ]);
    return { summary, pond, signedIn: !!user };
  }, []);
  const [acks, setAcks] = useState<readonly string[]>([]);
  const [typed, setTyped] = useState('');
  const [copy, setCopy] = useState<'downloaded' | 'downloadError' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const word = t('eraseAll.word');
  const ready =
    !!data &&
    left === 0 &&
    acks.length === ACKS.length &&
    typed.trim().toLocaleUpperCase() === word;

  const download = async () => {
    try {
      const snapshot = await repo.exportJson({ includeMedia: true });
      downloadText(
        `hanzi-studio_con-audio_${fileStamp()}.json`,
        JSON.stringify(snapshot, null, 2),
        'application/json',
      );
      setCopy('downloaded');
    } catch {
      setCopy('downloadError');
    }
  };

  const erase = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      await eraseEverything(services);
      // Si riparte da zero: nessun servizio di prima deve restare in memoria.
      window.location.replace(import.meta.env.BASE_URL);
    } catch (e) {
      setError(
        e instanceof StillSignedInError
          ? t('eraseAll.errorAccount')
          : t('eraseAll.error', { message: errorMessage(e) }),
      );
      setBusy(false);
    }
  };

  const s = data?.summary;
  const row = (key: string, count: number, always = false): ReactNode =>
    (always || count > 0) && (
      <li key={key}>
        <strong>{count.toLocaleString(i18n.language)}</strong>
        <span>{t(`eraseAll.${key}`, { count })}</span>
      </li>
    );
  const online = !!data && (data.signedIn || data.summary.everOnline);

  return (
    <section className="erase" aria-labelledby="erase-title">
      <header className="erase__head">
        <OctagonAlert aria-hidden="true" size={52} strokeWidth={1.8} />
        <p className="erase__kicker">
          <span lang="zh-CN">危险</span> wēixiǎn · {t('eraseAll.kicker')}
        </p>
        <h1 id="erase-title">{t('eraseAll.h')}</h1>
        {data && <p>{t(online ? 'eraseAll.leadOnline' : 'eraseAll.leadLocal')}</p>}
      </header>

      <h2>{t('eraseAll.lose')}</h2>
      {s && (
        <ul className="erase__losses" data-testid="erase-losses">
          {row('words', s.words, true)}
          {row('answers', s.answers, true)}
          {row('days', s.days)}
          {data.pond && (
            <li>
              <strong lang="zh-CN">鲤</strong>
              <span>
                {t('eraseAll.mascot', {
                  name: data.pond.current.name,
                  form: t(`pond.form.${data.pond.progress.form}`),
                })}
              </span>
            </li>
          )}
          {data.pond && row('coins', data.pond.balance)}
          {row('texts', s.texts)}
          {row('audio', s.audio)}
          {row('copies', s.safetyCopies)}
        </ul>
      )}

      <h2>{t('eraseAll.after')}</h2>
      <ul className="erase__after">
        <li>{t('eraseAll.afterEmpty')}</li>
        <li>{t('eraseAll.afterCopies')}</li>
        <li>{t('eraseAll.afterKeep')}</li>
      </ul>

      {data && (
        <>
          <h2>{t('eraseAll.online')}</h2>
          <p data-testid="erase-online">
            {t(
              data.signedIn
                ? 'eraseAll.onlineIn'
                : data.summary.everOnline
                  ? 'eraseAll.onlineOut'
                  : 'eraseAll.onlineNone',
            )}
          </p>
        </>
      )}

      <div className="erase__rescue">
        <h2>{t('eraseAll.alt')}</h2>
        <p>{t('eraseAll.altText')}</p>
        <button type="button" className="button" onClick={() => void download()}>
          <Download aria-hidden="true" size={18} /> {t('eraseAll.download')}
        </button>
        <p role="status">{copy && t(`eraseAll.${copy}`)}</p>
        <p className="small">{t('eraseAll.altReset')}</p>
      </div>

      <fieldset className="erase__acks">
        <legend>{t('eraseAll.ack')}</legend>
        {ACKS.map((a) => (
          <label key={a}>
            <input
              type="checkbox"
              checked={acks.includes(a)}
              disabled={busy}
              onChange={(e) =>
                setAcks((old) =>
                  e.target.checked ? [...old, a] : old.filter((x) => x !== a),
                )
              }
            />
            <span>{t(`eraseAll.${a}`)}</span>
          </label>
        ))}
      </fieldset>

      <label className="erase__word">
        <span>{t('eraseAll.type', { word })}</span>
        <input
          className="input"
          value={typed}
          disabled={left > 0 || busy}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          onChange={(e) => setTyped(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="button button--danger erase__go"
        disabled={!ready || busy}
        onClick={() => void erase()}
      >
        {busy
          ? t('eraseAll.working')
          : left > 0
            ? t('eraseAll.locked', { count: left })
            : t('eraseAll.confirm')}
      </button>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      <div className="erase__bar">
        <span
          className="erase__meter"
          aria-hidden="true"
          style={{ transform: `scaleX(${1 - left / READ_SECONDS})` }}
        />
        <p data-testid="erase-timer">
          {left > 0 ? t('eraseAll.wait', { count: left }) : t('eraseAll.waitDone')}
        </p>
        <Link className="button button--secondary" to="/impostazioni" replace>
          {t('eraseAll.back')}
        </Link>
      </div>
      <p className="sr-only" role="status">
        {left === 0 ? t('eraseAll.waitDone') : ''}
      </p>
    </section>
  );
}
