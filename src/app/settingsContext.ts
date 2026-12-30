// Contesto delle Impostazioni: forma dei valori condivisi.
import { createContext } from 'react';
import type { SettingSection } from '../core/settingsRegistry';

export interface SettingsValues {
  /** Valori correnti; null mentre si caricano dall'archivio. */
  values: Record<string, unknown> | null;
  set: (key: string, raw: unknown) => Promise<void>;
  resetSection: (section?: SettingSection) => Promise<void>;
}

export const SettingsContext = createContext<SettingsValues | null>(null);
