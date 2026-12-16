// Eliminazione definitiva dei lemmi archiviati, con doppia conferma (unico punto in cui si cancella davvero).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';

export function DangerZone() {
  const { t } = useTranslation();
  const { repo } = useData();
  const { data: counts } = useRepoQuery((r) => r.countLemmas(), []);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [result, setResult] = useState('');
  const archived = counts?.archived ?? 0;

  const purge = async () => {
    const n = await repo.purgeArchived();
    setStep(0);
    setResult(t('danger.done', { count: n }));
  };

  return (
    <section className="card card--danger" aria-labelledby="danger-title">
      <h2 id="danger-title">{t('danger.title')}</h2>
      <p>{t('danger.description', { count: archived })}</p>
      {step === 0 && (
        <button
          type="button"
          className="button button--danger"
          disabled={archived === 0}
          onClick={() => {
            setResult('');
            setStep(1);
          }}
        >
          {t('danger.start')}
        </button>
      )}
      {step === 1 && (
        <div className="alert" role="alert">
          <p>{t('danger.first', { count: archived })}</p>
          <div className="toolbar">
            <button
              type="button"
              className="button button--danger"
              onClick={() => setStep(2)}
            >
              {t('danger.continue')}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setStep(0)}
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
      {step === 2 && (
        <div className="alert" role="alert">
          <p>
            <strong>{t('danger.second', { count: archived })}</strong>
          </p>
          <div className="toolbar">
            <button
              type="button"
              className="button button--danger"
              onClick={() => void purge()}
            >
              {t('danger.confirm', { count: archived })}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setStep(0)}
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
      <p role="status" aria-live="polite">
        {result}
      </p>
    </section>
  );
}
