// Pannello compatto del ripasso: parole nuove, durata e obiettivi, contenuto della sessione, ripristino. Le spiegazioni si aprono con «?».
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { useSettingsValues } from '../../app/useSettingsValues';
import { useStudySettings } from '../../app/useStudySettings';
import {
  SETTING_WRITING_GOAL,
  WRITING_GOAL,
  readWritingGoal,
} from '../../core/homeProgress';
import { HSK_AUTO_THRESHOLD } from '../../core/hskAuto';
import { COMPETENCIES } from '../../core/model';
import type { Competency } from '../../core/model';
import {
  EXTRA_PER_DAY,
  NEW_PER_DAY,
  REVIEWS_PER_DAY,
  SESSION_MINUTES,
} from '../../core/studySettings';
import { PointsSettings } from '../points/PointsSettings';
import { SrsReset } from './SettingsExtras';
import { TutorMomentSetting } from './TutorMomentSetting';
import { WritingModeSection } from './WritingModeSection';

const SETTING_HSK_THRESHOLD = 'hsk.autoAddThreshold';

/** Gruppo con titolo e «?» che mostra o nasconde le spiegazioni di tutte le sue voci. */
function Group({
  title,
  children,
}: {
  title: string;
  children: (hints: boolean) => ReactNode;
}) {
  const { t } = useTranslation();
  const [hints, setHints] = useState(false);
  return (
    <section className="set-group" aria-label={title}>
      <header className="set-group__head">
        <h4 className="settings-block__title">{title}</h4>
        <button
          type="button"
          className="set-group__help"
          aria-expanded={hints}
          aria-label={t('settings.review.explain', { group: title })}
          onClick={() => setHints(!hints)}
        >
          ?
        </button>
      </header>
      <div className="set-group__body">{children(hints)}</div>
    </section>
  );
}

/** Numero su una riga. Si può svuotare mentre si scrive; vale appena è nei limiti, o si corregge all'uscita. */
function NumberRow({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint: string | false;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const parse = (raw: string) => (raw.trim() === '' ? NaN : Math.round(Number(raw)));
  return (
    <div className="set-num">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft ?? String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = parse(e.target.value);
          if (n >= min && n <= max) onChange(n);
        }}
        onBlur={() => {
          const n = draft === null ? NaN : parse(draft);
          if (Number.isFinite(n) && (n < min || n > max))
            onChange(Math.min(max, Math.max(min, n)));
          setDraft(null);
        }}
      />
      {hint && <small className="field__hint">{hint}</small>}
    </div>
  );
}

function SwitchRow({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string | false;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div>
      <label className="settings-check">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => onChange(e.target.checked)}
        />
        {label}
      </label>
      {hint && <small className="field__hint">{hint}</small>}
    </div>
  );
}

export function ReviewSettings() {
  const { t } = useTranslation();
  const { repo } = useData();
  const { values, set } = useSettingsValues();
  const { settings, update } = useStudySettings();
  const { data: saved } = useRepoQuery(
    async (r) => ({
      writing: readWritingGoal(await r.getSetting<number>(SETTING_WRITING_GOAL)),
      threshold:
        (await r.getSetting<number>(SETTING_HSK_THRESHOLD)) ?? HSK_AUTO_THRESHOLD.default,
    }),
    [],
  );
  // La scelta appena fatta vale subito sullo schermo, senza aspettare la rilettura.
  const [local, setLocal] = useState<{ writing?: number; threshold?: number }>({});
  if (!values || !settings || !saved) return null;

  const newPerDay = Number(values.newPerDay);
  const toggleMode = (c: Competency) => {
    const next = COMPETENCIES.filter(
      (x) => settings.competencies.includes(x) !== (x === c),
    );
    if (next.length) void update({ competencies: next });
  };

  return (
    <div className="set-panel">
      <Group title={t('settings.review.new')}>
        {(hints) => (
          <>
            <NumberRow
              label={t('settings.reg.newPerDay.l')}
              hint={
                newPerDay === 0
                  ? t('settings.review.zero')
                  : hints && t('settings.reg.newPerDay.h')
              }
              value={newPerDay}
              min={NEW_PER_DAY.min}
              max={NEW_PER_DAY.max}
              onChange={(n) => void set('newPerDay', n)}
            />
            <SwitchRow
              label={t('settings.reg.hskAuto.l')}
              hint={hints && t('settings.reg.hskAuto.h')}
              on={Boolean(values.hskAuto)}
              onChange={(on) => void set('hskAuto', on)}
            />
            {Boolean(values.hskAuto) && (
              <NumberRow
                label={t('settings.review.threshold')}
                hint={hints && t('hsk.autoAdd.thresholdHint')}
                value={local.threshold ?? saved.threshold}
                min={HSK_AUTO_THRESHOLD.min}
                max={HSK_AUTO_THRESHOLD.max}
                onChange={(threshold) => {
                  setLocal((l) => ({ ...l, threshold }));
                  void repo.setSetting(SETTING_HSK_THRESHOLD, threshold);
                }}
              />
            )}
          </>
        )}
      </Group>

      <Group title={t('settings.review.goals')}>
        {(hints) => (
          <>
            <NumberRow
              label={t('settings.review.minutes')}
              hint={hints && t('settings.study.minutesHint')}
              value={settings.sessionMinutes}
              min={SESSION_MINUTES.min}
              max={SESSION_MINUTES.max}
              onChange={(sessionMinutes) => void update({ sessionMinutes })}
            />
            <NumberRow
              label={t('settings.reg.revPerDay.l')}
              hint={
                Number(values.revPerDay) === 0
                  ? t('settings.review.noCap')
                  : hints && t('settings.reg.revPerDay.h')
              }
              value={Number(values.revPerDay)}
              min={REVIEWS_PER_DAY.min}
              max={REVIEWS_PER_DAY.max}
              onChange={(n) => void set('revPerDay', n)}
            />
            <NumberRow
              label={t('settings.review.extra')}
              hint={hints && t('settings.review.extraHint')}
              value={settings.extraPerDay}
              min={EXTRA_PER_DAY.min}
              max={EXTRA_PER_DAY.max}
              onChange={(extraPerDay) => void update({ extraPerDay })}
            />
            <NumberRow
              label={t('settings.review.writing')}
              hint={false}
              value={local.writing ?? saved.writing}
              min={WRITING_GOAL.min}
              max={WRITING_GOAL.max}
              onChange={(writing) => {
                setLocal((l) => ({ ...l, writing }));
                void repo.setSetting(SETTING_WRITING_GOAL, writing);
              }}
            />
            <PointsSettings hints={hints} />
          </>
        )}
      </Group>

      <Group title={t('settings.review.session')}>
        {(hints) => (
          <>
            <fieldset className="set-modes">
              <legend>{t('settings.study.modes')}</legend>
              {COMPETENCIES.map((c) => (
                <label key={c} className="set-chip">
                  <input
                    type="checkbox"
                    checked={settings.competencies.includes(c)}
                    onChange={() => toggleMode(c)}
                  />
                  {t(`study.competency.${c}`)}
                </label>
              ))}
            </fieldset>
            <SwitchRow
              label={t('settings.review.matching')}
              hint={hints && t('settings.review.matchingHint')}
              on={settings.matching}
              onChange={(matching) => void update({ matching })}
            />
            <SwitchRow
              label={t('settings.review.voice')}
              hint={hints && t('settings.review.voiceHint')}
              on={settings.listeningVoice}
              onChange={(listeningVoice) => void update({ listeningVoice })}
            />
            <SwitchRow
              label={t('settings.study.swipe')}
              hint={hints && t('settings.study.swipeHint')}
              on={settings.enableSwipe}
              onChange={(enableSwipe) => void update({ enableSwipe })}
            />
            <SwitchRow
              label={t('settings.review.extraState')}
              hint={hints && t('settings.review.extraStateHint')}
              on={settings.extraUpdatesState}
              onChange={(extraUpdatesState) => void update({ extraUpdatesState })}
            />
            <TutorMomentSetting hints={hints} />
            <WritingModeSection hints={hints} />
          </>
        )}
      </Group>

      <SrsReset />
    </div>
  );
}
