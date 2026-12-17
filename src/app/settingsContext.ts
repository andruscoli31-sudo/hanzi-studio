// Contesto delle Impostazioni: forma dei valori e chiavi di storage delle preferenze globali (profilo e profilo personalizzato).
import { createContext } from 'react';
import type { SettingSection } from '../core/settingsRegistry';
import type { ProfileId } from '../core/settingsValues';

export const SETTING_PROFILE = 'ui.settings.profile';
export const SETTING_CUSTOM_PROFILE = 'ui.settings.customProfile';

export interface SettingsValues {
  /** Valori correnti; null mentre si caricano dall'archivio. */
  values: Record<string, unknown> | null;
  profile: ProfileId;
  set: (key: string, raw: unknown) => Promise<void>;
  applyProfile: (profile: ProfileId) => Promise<void>;
  resetSection: (section?: SettingSection) => Promise<void>;
}

export const SettingsContext = createContext<SettingsValues | null>(null);
