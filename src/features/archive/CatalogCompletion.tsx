// Bozze → «Completa dal catalogo»: anteprima di ciò che il catalogo può riempire e conferma.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import type { CatalogCompletion as Completion } from '../../core/catalogoArchivio';

/** Righe mostrate nell'anteprima; le altre si contano. */
const SHOWN = 50;

export function CatalogCompletion() {
  const { t } = useTranslation();
  const { repo } = useData();
  const [plan, setPlan] = useState<Completion[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await work();
    } catch {
      setMessage(t('catalog.unavailable'));
    } finally {
      setBusy(false);
    }
  };
  const preview = () =>
    run(async () => {
      const found = await repo.previewCatalogCompletion();
      setPlan(found.length ? found : null);
      if (!found.length) setMessage(t('drafts.catalog.none'));
    });
  const apply = () =>
    run(async () => {
      const count = await repo.applyCatalogCompletion(plan!.map((c) => c.lemmaId));
      setPlan(null);
      setMessage(t('drafts.catalog.done', { count }));
    });

  return (
    <div className="box bozze-catalog" data-testid="catalog-completion">
      <b>{t('drafts.catalog.title')}</b>
      <p className="muted small">{t('drafts.catalog.hint')}</p>
      {!plan ? (
        <button
          type="button"
          className="button button--secondary"
          disabled={busy}
          onClick={() => void preview()}
        >
          {t('drafts.catalog.preview')}
        </button>
      ) : (
        <>
          <p>{t('drafts.catalog.count', { count: plan.length })}</p>
          <ul className="plain-list bozze-catalog__list">
            {plan.slice(0, SHOWN).map((c) => (
              <li key={c.lemmaId}>
                <span className="hanzi" lang="zh-CN">
                  {c.zh}
                </span>{' '}
                <span className="pinyin">{c.pinyin}</span>{' '}
                <span>{c.patch.meaningsIt.join('; ')}</span>
              </li>
            ))}
          </ul>
          {plan.length > SHOWN && (
            <p className="muted small">
              {t('drafts.catalog.more', { count: plan.length - SHOWN })}
            </p>
          )}
          <div className="bozze-vecchia__buttons">
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => void apply()}
            >
              {t('drafts.catalog.confirm', { count: plan.length })}
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={busy}
              onClick={() => setPlan(null)}
            >
              {t('drafts.catalog.cancel')}
            </button>
          </div>
        </>
      )}
      {message && (
        <p role="status" className="muted">
          {message}
        </p>
      )}
    </div>
  );
}
