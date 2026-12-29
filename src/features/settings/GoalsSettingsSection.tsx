// Obiettivi del giorno: il target di scrittura è modificabile (predefinito 10); le nuove parole stanno nel ripasso, i ripassi nel piano.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { PointsSettings } from '../points/PointsSettings';
import {
  SETTING_WRITING_GOAL,
  WRITING_GOAL,
  readWritingGoal,
} from '../../core/homeProgress';

export function GoalsSettingsSection() {
  const { t } = useTranslation();
  const { repo } = useData();
  const [value, setValue] = useState<string>(String(WRITING_GOAL.default));

  useEffect(() => {
    let alive = true;
    void repo.getSetting<number>(SETTING_WRITING_GOAL).then((saved) => {
      if (alive) setValue(String(readWritingGoal(saved)));
    });
    return () => {
      alive = false;
    };
  }, [repo]);

  const change = (raw: string) => {
    setValue(raw);
    if (raw.trim() === '' || !Number.isFinite(Number(raw))) return;
    void repo.setSetting(SETTING_WRITING_GOAL, readWritingGoal(raw));
  };

  return (
    <fieldset className="card">
      <legend>{t('settings.goals.title')}</legend>
      <label className="field__label" htmlFor="goal-writing">
        {t('settings.goals.writing')}
      </label>
      <input
        id="goal-writing"
        type="number"
        inputMode="numeric"
        className="input"
        min={WRITING_GOAL.min}
        max={WRITING_GOAL.max}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      <p className="field__hint">{t('settings.goals.writingHint')}</p>
      <p className="field__hint">{t('settings.goals.newHint')}</p>
      <p className="field__hint">{t('settings.goals.reviewHint')}</p>
      <PointsSettings />
    </fieldset>
  );
}
