// Le novità del ponte con Interactive: un invito nella Home e un giro in cinque passi, che si può saltare e rifare dalle Impostazioni.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { PERCORSO_INTERACTIVE } from '../../ponte/contratto';
import { MoonGate } from './InteractiveLink';

export const SETTING_NEWS_SEEN = 'bridge.newsSeen';

/** Passi del giro: carattere guida e destinazione vera dell'app. */
const STEPS = [
  { key: 'gate', zh: '门', to: null },
  { key: 'arrivals', zh: '来', to: '/bozze?vista=arrivi' },
  { key: 'encounters', zh: '见', to: '/archivio' },
  { key: 'back', zh: '回', to: null },
  { key: 'sync', zh: '同', to: '/impostazioni?apri=interactive' },
] as const;

export function NewsCard({ fallback }: { fallback?: ReactNode }) {
  const { t } = useTranslation();
  const { repo } = useData();
  /** null finché non si sa se le novità sono già state viste. */
  const [show, setShow] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    void repo.getSetting(SETTING_NEWS_SEEN).then((seen) => {
      if (alive) setShow(!seen);
    });
    return () => {
      alive = false;
    };
  }, [repo]);
  const seen = () => {
    setShow(false);
    void repo.setSetting(SETTING_NEWS_SEEN, new Date().toISOString());
  };
  return (
    <>
      {show === false && fallback}
      {show && (
        <aside
          className="news-card"
          aria-label={t('bridge.news.label')}
          data-testid="news-card"
        >
          <MoonGate size={40} />
          <div>
            <strong>{t('bridge.news.title')}</strong>
            <p>{t('bridge.news.text')}</p>
            <div className="toolbar">
              <button type="button" className="button" onClick={() => setOpen(true)}>
                {t('bridge.news.start')}
              </button>
              <button type="button" className="button button--secondary" onClick={seen}>
                {t('bridge.news.skip')}
              </button>
            </div>
          </div>
        </aside>
      )}
      {open && (
        <NewsTour
          onClose={() => {
            setOpen(false);
            seen();
          }}
        />
      )}
    </>
  );
}

export function NewsTour({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [i, setI] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal?.();
  }, []);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <dialog
      ref={ref}
      className="news-tour"
      aria-labelledby="news-step"
      onClose={onClose}
      data-testid="news-tour"
    >
      <p className="news-tour__zh" lang="zh-CN" aria-hidden="true">
        {step.zh}
      </p>
      <p className="news-tour__count">
        {t('bridge.news.step', { n: i + 1, total: STEPS.length })}
      </p>
      <h2 id="news-step">{t(`bridge.news.${step.key}.title`)}</h2>
      <p>{t(`bridge.news.${step.key}.text`)}</p>
      {(step.to || step.key === 'gate') && (
        <button
          type="button"
          className="link-button"
          onClick={() => {
            onClose();
            if (step.to) navigate(step.to);
            else window.location.assign(PERCORSO_INTERACTIVE);
          }}
        >
          {t(`bridge.news.${step.key}.go`)}
        </button>
      )}
      <div className="news-tour__nav">
        <button type="button" className="button button--secondary" onClick={onClose}>
          {t('bridge.news.close')}
        </button>
        {i > 0 && (
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setI(i - 1)}
          >
            {t('bridge.news.prev')}
          </button>
        )}
        <button
          type="button"
          className="button"
          onClick={() => (last ? onClose() : setI(i + 1))}
        >
          {t(last ? 'bridge.news.finish' : 'bridge.news.next')}
        </button>
      </div>
    </dialog>
  );
}
