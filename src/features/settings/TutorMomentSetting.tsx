// Impostazione: quando proporre il contenuto dell'AI nella sessione di oggi (inizio, tra le carte, fine).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import {
  SETTING_TUTOR_MOMENT,
  TUTOR_MOMENTS,
  readTutorMoment,
} from '../../core/activities';
import type { TutorMoment } from '../../core/activities';

export function TutorMomentSetting({ hints }: { hints: boolean }) {
  const { t } = useTranslation();
  const { repo } = useData();
  const { data: saved } = useRepoQuery(
    async (r) => readTutorMoment(await r.getSetting(SETTING_TUTOR_MOMENT)),
    [],
  );
  const [choice, setChoice] = useState<TutorMoment | null>(null);
  const value = choice ?? saved ?? 'start';
  return (
    <fieldset className="settings-row">
      <legend className="settings-row__label">{t('settings.tutorMoment.title')}</legend>
      <div className="segmented segmented--small">
        {TUTOR_MOMENTS.map((m) => (
          <label key={m}>
            <input
              type="radio"
              name="momento-contenuto"
              checked={value === m}
              onChange={() => {
                setChoice(m);
                void repo.setSetting(SETTING_TUTOR_MOMENT, m);
              }}
            />
            {t(`settings.tutorMoment.${m}`)}
          </label>
        ))}
      </div>
      {hints && <small className="field__hint">{t('settings.tutorMoment.hint')}</small>}
    </fieldset>
  );
}
