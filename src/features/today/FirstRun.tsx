// Primo avvio: livello, parole nuove al giorno e subito la prima carta. Le altre strade restano sotto, in piccolo.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { CatalogStatus } from '../../app/CatalogStatus';
import { useData } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { useCatalogQuery } from '../../app/useCatalog';
import { useSettingsValues } from '../../app/useSettingsValues';
import { CATALOG_LEVELS } from '../../core/catalogo';
import type { CatalogLevel } from '../../core/catalogo';
import { errorMessage } from '../../core/errorMessage';
import { SETTING_START_LEVEL } from '../../core/hskAuto';
import { LEVEL_NUMBER_ZH } from '../catalog/catalogView';

const PACES = [5, 10, 20] as const;
const SAMPLE = 3;

export function FirstRun() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const navigate = useNavigate();
  const { set } = useSettingsValues();
  const manifest = useCatalogQuery((c) => c.manifest(), []);
  const [level, setLevel] = useState<CatalogLevel>(1);
  const [pace, setPace] = useState<number>(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const words = useCatalogQuery(
    async (c) => ({ level, items: await c.load('lemmi', level) }),
    [level],
  );
  // Cambiando livello restano per un attimo le parole di prima: contano solo quelle del livello scelto.
  const items = words.data?.level === level ? words.data.items : undefined;

  const start = async () => {
    if (!items) return;
    setBusy(true);
    setError('');
    try {
      await set('newPerDay', pace);
      await repo.setSetting(SETTING_START_LEVEL, level);
      await repo.addCatalogWords(items);
      navigate('/allenamento/sessione?modo=oggi&primo=1');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const available = (l: CatalogLevel) =>
    manifest.data?.files.some((f) => f.type === 'lemmi' && f.level === l) ?? false;

  return (
    <div className="first-run" data-testid="first-run">
      <p className="first-run__lead">{t('firstRun.lead')}</p>

      <fieldset className="first-run__step">
        <legend>
          <span aria-hidden="true" lang="zh-CN">
            一
          </span>
          {t('firstRun.level')}
        </legend>
        <div className="first-run__levels">
          {CATALOG_LEVELS.map((l) => (
            <label key={l} data-level={l}>
              <input
                type="radio"
                name="livello"
                checked={level === l}
                disabled={!available(l) || busy}
                onChange={() => setLevel(l)}
              />
              <span className="sr-only">HSK </span>
              <b>{l === 7 ? '7–9' : l}</b>
              <span aria-hidden="true" lang="zh-CN">
                {LEVEL_NUMBER_ZH[l - 1]}
              </span>
            </label>
          ))}
        </div>
        <p className="first-run__about" role="status">
          {t(`firstRun.about.${level}`)}
        </p>
        {items ? (
          <ul className="first-run__sample" aria-label={t('firstRun.sample')}>
            {items.slice(0, SAMPLE).map((w) => (
              <li key={w.id}>
                <span className="hanzi" lang="zh-CN">
                  {w.simplified}
                </span>
                <Pinyin text={w.pinyin} />
                <span className="muted">
                  {
                    (i18n.language.startsWith('en') && w.meaningsEn?.length
                      ? w.meaningsEn
                      : w.meaningsIt)[0]
                  }
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <CatalogStatus query={words} />
        )}
      </fieldset>

      <fieldset className="first-run__step">
        <legend>
          <span aria-hidden="true" lang="zh-CN">
            二
          </span>
          {t('firstRun.pace')}
        </legend>
        <div className="segmented first-run__paces">
          {PACES.map((n) => (
            <label key={n}>
              <input
                type="radio"
                name="ritmo"
                checked={pace === n}
                disabled={busy}
                onChange={() => setPace(n)}
              />
              <b>{n}</b>&nbsp;{t(`firstRun.paces.${n}`)}
            </label>
          ))}
        </div>
        <p className="muted small">{t('firstRun.paceHint')}</p>
      </fieldset>

      <button
        type="button"
        className="button first-run__go"
        disabled={!items || busy}
        onClick={() => void start()}
      >
        {t(busy ? 'firstRun.preparing' : 'firstRun.go')}
        <ArrowRight aria-hidden="true" size={20} />
      </button>
      {error && (
        <p role="alert" className="field__error">
          {error}
        </p>
      )}

      <p className="first-run__other">
        {t('firstRun.other')}{' '}
        <Link to="/archivio/import-export">{t('firstRun.restore')}</Link>
        {' · '}
        <Link to="/archivio/nuovo">{t('firstRun.own')}</Link>
        {' · '}
        <Link to="/archivio/catalogo">{t('firstRun.browse')}</Link>
        {' · '}
        <Link to="/aiuto">{t('firstRun.help')}</Link>
      </p>
    </div>
  );
}
