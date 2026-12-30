// Lo stagno per le schermate: se la mascotte si mostra, che cosa sa l'archivio, e i nomi dei livelli.
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { SettingsContext } from '../../app/settingsContext';
import type { MascotForm, TargetLevel } from '../../core/pond/mascot';
import type { Look } from '../../core/pond/shop';
import { pondReady } from '../../core/pond/switch';
import type { PondState } from '../../data/pond';

/** «Mascotte e monete» nelle Impostazioni. Finché le preferenze si caricano vale `undefined`. */
export function useMascotOn(): boolean | undefined {
  const values = useContext(SettingsContext)?.values;
  if (!pondReady()) return false;
  return values ? Boolean(values.mascot) : undefined;
}

/** `undefined` mentre carica, `null` se la mascotte non è ancora nata. */
export function usePond(): PondState | null | undefined {
  return useRepoQuery(async (r) => {
    const state = await r.pond.state();
    if (state) seen = { form: state.progress.form, look: state.look };
    return state;
  }, []).data;
}

/** Com'era la mascotte l'ultima volta che si è vista: per attese e schermate vuote, senza rileggere l'archivio. */
let seen: { form: MascotForm; look?: Look } = { form: 'fry' };
export const lastSeenMascot = () => seen;

export function useLevelName(): (level: TargetLevel) => string {
  const { t } = useTranslation();
  return (level) => (level === 7 ? t('pond.levelTop') : t('pond.level', { level }));
}
