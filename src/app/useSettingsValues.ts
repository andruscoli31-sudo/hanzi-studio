// Hook per leggere e cambiare le Impostazioni (dentro SettingsValuesProvider).
import { useContext } from 'react';
import { SettingsContext } from './settingsContext';
import type { SettingsValues } from './settingsContext';

export function useSettingsValues(): SettingsValues {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettingsValues va usato dentro SettingsValuesProvider');
  return ctx;
}
