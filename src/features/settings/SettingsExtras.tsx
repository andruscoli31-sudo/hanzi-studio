// Voci delle Impostazioni fuori dal registro: lingua, dimensione del testo, pinyin e ripristino del ripasso.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { usePreferences } from '../../app/PreferencesProvider';
import { FONT_SIZES } from '../../app/preferences';
import { LANGUAGES, setLanguage } from '../../i18n';
import type { Language } from '../../i18n';

/** Lingua, dimensione del testo e pinyin: sono preferenze dell'app, non del registro. */
export function LookExtras() {
  const { t, i18n } = useTranslation();
  const { showPinyin, setShowPinyin, fontSize, setFontSize } = usePreferences();
  return (
    <>
      <fieldset className="settings-row">
        <legend className="settings-row__label">{t('settings.language.title')}</legend>
        <div className="segmented">
          {LANGUAGES.map((lang: Language) => (
            <label key={lang}>
              <input
                type="radio"
                name="lingua"
                value={lang}
                checked={i18n.language === lang}
                onChange={() => void setLanguage(lang)}
              />
              {t(`settings.language.${lang}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="settings-row">
        <legend className="settings-row__label">{t('settings.fontSize.title')}</legend>
        <div className="segmented">
          {FONT_SIZES.map((size) => (
            <label key={size}>
              <input
                type="radio"
                name="dimensione"
                value={size}
                checked={fontSize === size}
                onChange={() => setFontSize(size)}
              />
              {t(`settings.fontSize.${size}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="settings-row">
        <legend className="settings-row__label">{t('pinyin.label')}</legend>
        <div className="segmented">
          <label>
            <input
              type="radio"
              name="pinyin"
              checked={showPinyin}
              onChange={() => setShowPinyin(true)}
            />
            {t('settings.pinyin.visible')}
          </label>
          <label>
            <input
              type="radio"
              name="pinyin"
              checked={!showPinyin}
              onChange={() => setShowPinyin(false)}
            />
            {t('settings.pinyin.hidden')}
          </label>
        </div>
        <small className="field__hint">{t('settings.pinyin.hint')}</small>
      </fieldset>
    </>
  );
}

/** Ripristino dei progressi di ripasso: due conferme, come nella vecchia app. L'archivio resta intatto. */
export function SrsReset() {
  const { t } = useTranslation();
  const { repo } = useData();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [result, setResult] = useState('');
  const reset = async () => {
    const r = await repo.resetSrs();
    setStep(0);
    setResult(t('settings.study.reset.done', { states: r.states, reviews: r.reviews }));
  };
  return (
    <div className="settings-row">
      <b className="settings-row__label">{t('settings.study.reset.title')}</b>
      {step === 0 && (
        <button
          type="button"
          className="button button--danger"
          onClick={() => setStep(1)}
        >
          {t('settings.study.reset.start')}
        </button>
      )}
      {step === 1 && (
        <div>
          <p>{t('settings.study.reset.first')}</p>
          <p className="field__hint">{t('settings.study.reset.description')}</p>
          <button
            type="button"
            className="button button--danger"
            onClick={() => setStep(2)}
          >
            {t('settings.v.continue')}
          </button>{' '}
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setStep(0)}
          >
            {t('settings.v.cancel')}
          </button>
        </div>
      )}
      {step === 2 && (
        <div>
          <p>
            <strong>{t('settings.study.reset.second')}</strong>
          </p>
          <button
            type="button"
            className="button button--danger"
            onClick={() => void reset()}
          >
            {t('settings.study.reset.confirm')}
          </button>{' '}
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setStep(0)}
          >
            {t('settings.v.cancel')}
          </button>
        </div>
      )}
      {result && (
        <p role="status" className="status--ok">
          {result}
        </p>
      )}
    </div>
  );
}
