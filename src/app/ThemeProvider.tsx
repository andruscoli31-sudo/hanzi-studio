// Provider globale del tema: tiene la preferenza in stato e segue i cambi del sistema.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { applyTheme, readStoredTheme, setTheme as persistTheme } from './theme';
import type { ThemePreference } from './theme';
import { onCommonPrefs, shareTheme } from './commonPrefs';

interface ThemeContextValue {
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredTheme);

  useEffect(() => {
    applyTheme(preference);
  }, [preference]);
  useEffect(() => onCommonPrefs(() => setPreferenceState(readStoredTheme())), []);

  const setPreference = useCallback((pref: ThemePreference) => {
    persistTheme(pref);
    shareTheme(pref);
    setPreferenceState(pref);
  }, []);

  const value = useMemo(
    () => ({ preference, setPreference }),
    [preference, setPreference],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme va usato dentro ThemeProvider');
  return ctx;
}
