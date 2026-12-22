// Impostazioni del collegamento con Interactive Hanzi: preferenze comuni, minuti al giorno, sincronizzazione tra dispositivi e giro delle novità.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { setSharingPrefs, sharingPrefs } from '../../app/commonPrefs';
import type { SyncStatus } from '../../data/sync/service';
import { COMUNI_PREDEFINITE, leggiComuni, scriviComuni } from '../../ponte/comuni';
import { PERCORSO_INTERACTIVE } from '../../ponte/contratto';
import { MoonGate } from '../bridge/InteractiveLink';
import { NewsTour } from '../bridge/NewsTour';

export function InteractiveSection() {
  const { t } = useTranslation();
  const [sharing, setSharing] = useState(sharingPrefs);
  const [minutes, setMinutes] = useState(() =>
    String((leggiComuni() ?? COMUNI_PREDEFINITE).minuti),
  );
  const [tour, setTour] = useState(false);
  return (
    <div className="card">
      <p>{t('bridge.settings.intro')}</p>
      <div className="toolbar">
        <a className="button" href={PERCORSO_INTERACTIVE}>
          <MoonGate size={18} /> {t('bridge.settings.open')}
        </a>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => setTour(true)}
        >
          {t('bridge.settings.tour')}
        </button>
      </div>
      <label className="check-row">
        <input
          type="checkbox"
          checked={sharing}
          onChange={(e) => {
            setSharing(e.target.checked);
            setSharingPrefs(e.target.checked);
          }}
        />
        <span>{t('bridge.settings.share')}</span>
      </label>
      <p className="field__hint">{t('bridge.settings.shareHint')}</p>
      <label className="field__label" htmlFor="goal-minutes">
        {t('bridge.settings.minutes')}
      </label>
      <input
        id="goal-minutes"
        type="number"
        inputMode="numeric"
        className="input"
        min={0}
        max={240}
        value={minutes}
        onChange={(e) => {
          setMinutes(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value.trim() && Number.isFinite(n)) scriviComuni({ minuti: n });
        }}
      />
      <p className="field__hint">{t('bridge.settings.minutesHint')}</p>
      {tour && <NewsTour onClose={() => setTour(false)} />}
    </div>
  );
}

export function SyncSection() {
  const { t, i18n } = useTranslation();
  const { sync } = useData();
  const [status, setStatus] = useState<SyncStatus>(sync.getStatus());
  useEffect(() => sync.subscribe(setStatus), [sync]);
  const { phase, lastAt, detail } = status;
  const active = phase !== 'disabled' && phase !== 'signedOut';
  return (
    <div className="card" data-testid="sync-section">
      <h2>{t('sync.title')}</h2>
      <p>{t('sync.intro')}</p>
      <p role="status" className={phase === 'error' ? 'status--error' : undefined}>
        <strong>{t(`sync.phase.${phase}`)}</strong>
        {phase === 'error' && detail && ` ${detail}`}
      </p>
      {lastAt && (
        <p className="muted small">
          {t('sync.last', { date: new Date(lastAt).toLocaleString(i18n.language) })}
        </p>
      )}
      <div className="toolbar">
        {active && phase !== 'otherUser' && phase !== 'deletions' && (
          <button
            type="button"
            className="button"
            disabled={phase === 'running'}
            onClick={() => void sync.run()}
          >
            {t('sync.now')}
          </button>
        )}
        {phase === 'deletions' && (
          <button
            type="button"
            className="button"
            onClick={() => {
              if (
                window.confirm(t('sync.confirmDeletions', { count: Number(detail) || 0 }))
              )
                void sync.run(true);
            }}
          >
            {t('sync.allowDeletions')}
          </button>
        )}
        {phase === 'otherUser' && (
          <button
            type="button"
            className="button"
            onClick={() => {
              if (window.confirm(t('sync.confirmSwitch'))) void sync.switchAccount();
            }}
          >
            {t('sync.switch')}
          </button>
        )}
      </div>
      <p className="field__hint">{t('sync.notes')}</p>
    </div>
  );
}
