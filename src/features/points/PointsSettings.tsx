// Impostazioni dei punti: mostrarli o nasconderli. L'obiettivo si cambia anche dalla pagina dei punti.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { GoalStepper } from './GoalStepper';

export function PointsSettings() {
  const { t } = useTranslation();
  const { repo } = useData();
  const { data } = useRepoQuery((r) => r.getPointsToday(), []);
  const [choice, setChoice] = useState<boolean | null>(null);
  if (!data) return null;
  const shown = choice ?? data.shown;
  return (
    <>
      <label className="field field--check">
        <input
          type="checkbox"
          checked={shown}
          onChange={(e) => {
            setChoice(e.target.checked);
            void repo.setPointsShown(e.target.checked);
          }}
        />{' '}
        {t('points.settings')}
      </label>
      <p className="field__hint">{t('points.settingsHint')}</p>
      {shown && <GoalStepper goal={data.goal} />}
    </>
  );
}
