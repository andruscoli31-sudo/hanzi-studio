// Impostazioni dei punti: mostrarli o nasconderli. L'obiettivo si cambia anche dalla pagina dei punti.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { GoalStepper } from './GoalStepper';

export function PointsSettings({ hints }: { hints: boolean }) {
  const { t } = useTranslation();
  const { repo } = useData();
  const { data } = useRepoQuery((r) => r.getPointsToday(), []);
  const [choice, setChoice] = useState<boolean | null>(null);
  if (!data) return null;
  const shown = choice ?? data.shown;
  return (
    <>
      <label className="settings-check">
        <input
          type="checkbox"
          checked={shown}
          onChange={(e) => {
            setChoice(e.target.checked);
            void repo.setPointsShown(e.target.checked);
          }}
        />
        {t('points.settings')}
      </label>
      {hints && <small className="field__hint">{t('points.settingsHint')}</small>}
      {shown && <GoalStepper goal={data.goal} hint={hints} />}
    </>
  );
}
