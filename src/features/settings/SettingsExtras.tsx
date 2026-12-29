// Voci delle Impostazioni che la vecchia app non ha e che la nuova app già usa: durata della sessione, ripasso infinito, obiettivi, modalità attive, reset SRS, lingua, dimensione e pinyin.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { useStudySettings } from '../../app/useStudySettings';
import { usePreferences } from '../../app/PreferencesProvider';
import { FONT_SIZES } from '../../app/preferences';
import { LANGUAGES, setLanguage } from '../../i18n';
import type { Language } from '../../i18n';
import { TutorMomentSetting } from './TutorMomentSetting';
import { COMPETENCIES } from '../../core/model';
import { EXTRA_PER_DAY, SESSION_MINUTES } from '../../core/studySettings';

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

/** Durata della sessione, ripasso infinito e modalità attive: voci della nuova app, senza doppioni nel registro. */
export function StudyExtras() {
  const { t } = useTranslation();
  const { settings, update } = useStudySettings();
  if (!settings) return null;
  const toggleMode = (c: (typeof COMPETENCIES)[number]) => {
    const on = settings.competencies.includes(c);
    const next = on
      ? settings.competencies.filter((x) => x !== c)
      : COMPETENCIES.filter((x) => x === c || settings.competencies.includes(x));
    if (next.length) void update({ competencies: next });
  };
  return (
    <>
      <TutorMomentSetting />
      <label className="settings-row">
        <span className="settings-row__label">{t('settings.study.sessionMinutes')}</span>
        <input
          className="input"
          type="number"
          inputMode="numeric"
          min={SESSION_MINUTES.min}
          max={SESSION_MINUTES.max}
          value={settings.sessionMinutes}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n) && e.target.value !== '')
              void update({
                sessionMinutes: Math.min(
                  SESSION_MINUTES.max,
                  Math.max(SESSION_MINUTES.min, Math.round(n)),
                ),
              });
          }}
        />
        <small className="field__hint">{t('settings.study.minutesHint')}</small>
      </label>
      <label className="settings-row">
        <span className="settings-row__label">{t('settings.study.extraPerDay')}</span>
        <input
          className="input"
          type="number"
          inputMode="numeric"
          min={EXTRA_PER_DAY.min}
          max={EXTRA_PER_DAY.max}
          value={settings.extraPerDay}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n) && e.target.value !== '')
              void update({
                extraPerDay: Math.min(
                  EXTRA_PER_DAY.max,
                  Math.max(EXTRA_PER_DAY.min, Math.round(n)),
                ),
              });
          }}
        />
        <small className="field__hint">{t('settings.study.extraUpdatesStateHint')}</small>
      </label>
      <label className="settings-check">
        <input
          type="checkbox"
          checked={settings.extraUpdatesState}
          onChange={(e) => void update({ extraUpdatesState: e.target.checked })}
        />
        {t('settings.study.extraUpdatesState')}
      </label>
      <label className="settings-check">
        <input
          type="checkbox"
          checked={settings.matching}
          onChange={(e) => void update({ matching: e.target.checked })}
        />
        {t('settings.study.matching')}
      </label>
      <label className="settings-check">
        <input
          type="checkbox"
          checked={settings.listeningVoice}
          onChange={(e) => void update({ listeningVoice: e.target.checked })}
        />
        {t('settings.study.listeningVoice')}
      </label>
      <fieldset className="settings-row">
        <legend className="settings-row__label">{t('settings.study.modes')}</legend>
        <div className="settings-checks">
          {COMPETENCIES.map((c) => (
            <label key={c} className="settings-check">
              <input
                type="checkbox"
                checked={settings.competencies.includes(c)}
                onChange={() => toggleMode(c)}
              />
              {t(`study.competency.${c}`)}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

/** Swipe sulla scheda: acceso o spento (le direzioni e la soglia sono nel registro). */
export function SwipeExtra() {
  const { t } = useTranslation();
  const { settings, update } = useStudySettings();
  if (!settings) return null;
  return (
    <div className="settings-row">
      <label className="settings-check">
        <input
          type="checkbox"
          checked={settings.enableSwipe}
          onChange={(e) => void update({ enableSwipe: e.target.checked })}
        />
        {t('settings.study.swipe')}
      </label>
      <small className="field__hint">{t('settings.study.swipeHint')}</small>
    </div>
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
      <p className="field__hint">{t('settings.study.reset.description')}</p>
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
