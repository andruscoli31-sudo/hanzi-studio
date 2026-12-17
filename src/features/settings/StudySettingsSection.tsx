// Impostazioni del ripasso: nuovi lemmi al giorno, durata, modalità attive, swipe e azzeramento dello stato di ripasso.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { useStudySettings } from '../../app/useStudySettings';
import { COMPETENCIES } from '../../core/model';
import type { Competency, Rating } from '../../core/model';
import { DEFAULT_SWIPE_MAP, SWIPE_DIRECTIONS, SWIPE_THRESHOLD } from '../../core/gesture';
import {
  EXTRA_PER_DAY,
  NEW_PER_DAY,
  SESSION_MINUTES,
  clampInt,
} from '../../core/studySettings';

export function StudySettingsSection() {
  const { t } = useTranslation();
  const { repo } = useData();
  const { settings, update } = useStudySettings();
  // Testo digitato nei campi numerici: si salva solo quando è un numero valido, così si può cancellare e riscrivere.
  const [draft, setDraft] = useState<{
    newPerDay?: string;
    minutes?: string;
    extra?: string;
  }>({});
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [result, setResult] = useState('');

  if (!settings) return null;

  const setNumber = (
    field: 'newPerDay' | 'minutes' | 'extra',
    raw: string,
    min: number,
    max: number,
  ) => {
    setDraft((d) => ({ ...d, [field]: raw }));
    const n = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(n)) return;
    const value = clampInt(n, min, max, min);
    void update(
      field === 'newPerDay'
        ? { newCardsPerDay: value }
        : field === 'extra'
          ? { extraPerDay: value }
          : { sessionMinutes: value },
    );
  };

  const toggle = (c: Competency) => {
    const on = settings.competencies.includes(c);
    const next = on
      ? settings.competencies.filter((x) => x !== c)
      : COMPETENCIES.filter((x) => x === c || settings.competencies.includes(x));
    if (next.length) void update({ competencies: next });
  };

  const reset = async () => {
    const r = await repo.resetSrs();
    setStep(0);
    setResult(t('settings.study.reset.done', { states: r.states, reviews: r.reviews }));
  };

  return (
    <>
      <section className="card" aria-labelledby="study-settings-title">
        <h2 id="study-settings-title">{t('settings.study.title')}</h2>

        <div className="field">
          <label className="field__label" htmlFor="set-new">
            {t('settings.study.newPerDay')}
          </label>
          <input
            id="set-new"
            className="input"
            type="number"
            inputMode="numeric"
            min={NEW_PER_DAY.min}
            max={NEW_PER_DAY.max}
            value={draft.newPerDay ?? String(settings.newCardsPerDay)}
            onChange={(e) =>
              setNumber('newPerDay', e.target.value, NEW_PER_DAY.min, NEW_PER_DAY.max)
            }
            onBlur={() => setDraft((d) => ({ ...d, newPerDay: undefined }))}
          />
          <p className="field__hint">
            {t('settings.study.range', { min: NEW_PER_DAY.min, max: NEW_PER_DAY.max })}
          </p>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="set-minutes">
            {t('settings.study.sessionMinutes')}
          </label>
          <input
            id="set-minutes"
            className="input"
            type="number"
            inputMode="numeric"
            min={SESSION_MINUTES.min}
            max={SESSION_MINUTES.max}
            value={draft.minutes ?? String(settings.sessionMinutes)}
            onChange={(e) =>
              setNumber(
                'minutes',
                e.target.value,
                SESSION_MINUTES.min,
                SESSION_MINUTES.max,
              )
            }
            onBlur={() => setDraft((d) => ({ ...d, minutes: undefined }))}
          />
          <p className="field__hint">
            {t('settings.study.range', {
              min: SESSION_MINUTES.min,
              max: SESSION_MINUTES.max,
            })}{' '}
            {t('settings.study.minutesHint')}
          </p>
        </div>

        <fieldset className="field">
          <legend className="field__label">{t('settings.study.modes')}</legend>
          <ul className="plain-list">
            {COMPETENCIES.map((c) => (
              <li key={c}>
                <label>
                  <input
                    type="checkbox"
                    checked={settings.competencies.includes(c)}
                    onChange={() => toggle(c)}
                  />{' '}
                  {t(`study.competency.${c}`)}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <div className="field">
          <label className="field__label" htmlFor="set-extra">
            {t('settings.study.extraPerDay')}
          </label>
          <input
            id="set-extra"
            className="input"
            type="number"
            inputMode="numeric"
            min={EXTRA_PER_DAY.min}
            max={EXTRA_PER_DAY.max}
            value={draft.extra ?? String(settings.extraPerDay)}
            onChange={(e) =>
              setNumber('extra', e.target.value, EXTRA_PER_DAY.min, EXTRA_PER_DAY.max)
            }
            onBlur={() => setDraft((d) => ({ ...d, extra: undefined }))}
          />
          <p className="field__hint">
            {t('settings.study.range', {
              min: EXTRA_PER_DAY.min,
              max: EXTRA_PER_DAY.max,
            })}
          </p>
        </div>

        <label>
          <input
            type="checkbox"
            checked={settings.extraUpdatesState}
            onChange={(e) => void update({ extraUpdatesState: e.target.checked })}
          />{' '}
          {t('settings.study.extraUpdatesState')}
        </label>
        <p className="field__hint">{t('settings.study.extraUpdatesStateHint')}</p>

        <label>
          <input
            type="checkbox"
            checked={settings.enableSwipe}
            onChange={(e) => void update({ enableSwipe: e.target.checked })}
          />{' '}
          {t('settings.study.swipe')}
        </label>
        <p className="field__hint">{t('settings.study.swipeHint')}</p>

        {settings.enableSwipe && (
          <>
            <div className="field">
              <label className="field__label" htmlFor="set-swipe-threshold">
                {t('settings.study.swipeThreshold')}: {settings.swipeThreshold}
              </label>
              <input
                id="set-swipe-threshold"
                className="input"
                type="range"
                min={SWIPE_THRESHOLD.min}
                max={SWIPE_THRESHOLD.max}
                step={SWIPE_THRESHOLD.step}
                value={settings.swipeThreshold}
                onChange={(e) => void update({ swipeThreshold: Number(e.target.value) })}
              />
              <p className="field__hint">
                {t('settings.study.swipeThresholdHint', {
                  min: SWIPE_THRESHOLD.min,
                  max: SWIPE_THRESHOLD.max,
                  default: SWIPE_THRESHOLD.default,
                })}
              </p>
            </div>

            <fieldset className="field">
              <legend className="field__label">
                {t('settings.study.swipeDirections')}
              </legend>
              {SWIPE_DIRECTIONS.map((d) => (
                <div className="field" key={d}>
                  <label className="field__label" htmlFor={`set-swipe-${d}`}>
                    {t(`settings.study.swipeDirection.${d}`)}
                  </label>
                  <select
                    id={`set-swipe-${d}`}
                    className="input"
                    value={settings.swipeMap[d]}
                    onChange={(e) =>
                      void update({
                        swipeMap: {
                          ...settings.swipeMap,
                          [d]: Number(e.target.value) as Rating,
                        },
                      })
                    }
                  >
                    {([1, 2, 3, 4] as const).map((r) => (
                      <option key={r} value={r}>
                        {t(`study.rating.${r}`)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              <button
                type="button"
                className="button button--secondary"
                onClick={() => void update({ swipeMap: { ...DEFAULT_SWIPE_MAP } })}
              >
                {t('settings.study.swipeDirectionsReset')}
              </button>
            </fieldset>
          </>
        )}
        <p className="field__hint">{t('settings.study.pinyinHint')}</p>
      </section>

      <section className="card card--danger" aria-labelledby="reset-srs-title">
        <h2 id="reset-srs-title">{t('settings.study.reset.title')}</h2>
        <p>{t('settings.study.reset.description')}</p>
        {step === 0 && (
          <button
            type="button"
            className="button button--danger"
            onClick={() => {
              setResult('');
              setStep(1);
            }}
          >
            {t('settings.study.reset.start')}
          </button>
        )}
        {step === 1 && (
          <div className="alert" role="alert">
            <p>{t('settings.study.reset.first')}</p>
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
              <strong>{t('settings.study.reset.second')}</strong>
            </p>
            <div className="toolbar">
              <button
                type="button"
                className="button button--danger"
                onClick={() => void reset()}
              >
                {t('settings.study.reset.confirm')}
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
    </>
  );
}
