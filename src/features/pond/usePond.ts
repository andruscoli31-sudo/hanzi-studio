// Lo stagno per le schermate: se la mascotte si mostra, che cosa sa l'archivio, e i nomi dei livelli.
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { useSettingsValues } from '../../app/useSettingsValues';
import type { TargetLevel } from '../../core/pond/mascot';
import { pondReady } from '../../core/pond/switch';
import type { PondState } from '../../data/pond';

/** «Mascotte e monete» nelle Impostazioni. Finché le preferenze si caricano vale `undefined`. */
export function useMascotOn(): boolean | undefined {
  const { values } = useSettingsValues();
  if (!pondReady()) return false;
  return values ? Boolean(values.mascot) : undefined;
}

/** `undefined` mentre carica, `null` se la mascotte non è ancora nata. */
export function usePond(): PondState | null | undefined {
  return useRepoQuery((r) => r.pond.state(), []).data;
}

export function useLevelName(): (level: TargetLevel) => string {
  const { t } = useTranslation();
  return (level) => (level === 7 ? t('pond.levelTop') : t('pond.level', { level }));
}
