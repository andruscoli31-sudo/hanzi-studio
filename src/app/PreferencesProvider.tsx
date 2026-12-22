// Provider delle preferenze di visualizzazione: pinyin mostrato o nascosto in tutta l'app, dimensione del testo.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import {
  applyFontSize,
  readFontSize,
  readShowPinyin,
  saveFontSize,
  saveShowPinyin,
} from './preferences';
import type { FontSize } from './preferences';
import { onCommonPrefs, shareFontSize, sharePinyin } from './commonPrefs';

interface PreferencesValue {
  showPinyin: boolean;
  setShowPinyin: (show: boolean) => void;
  fontSize: FontSize;
  setFontSize: (size: FontSize) => void;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [showPinyin, setShow] = useState(readShowPinyin);
  const [fontSize, setSize] = useState<FontSize>(readFontSize);

  useEffect(() => applyFontSize(fontSize), [fontSize]);
  useEffect(
    () =>
      onCommonPrefs(() => {
        setShow(readShowPinyin());
        setSize(readFontSize());
      }),
    [],
  );

  const setShowPinyin = useCallback((show: boolean) => {
    saveShowPinyin(show);
    sharePinyin(show);
    setShow(show);
  }, []);
  const setFontSize = useCallback((size: FontSize) => {
    saveFontSize(size);
    shareFontSize(size);
    setSize(size);
  }, []);

  const value = useMemo(
    () => ({ showPinyin, setShowPinyin, fontSize, setFontSize }),
    [showPinyin, setShowPinyin, fontSize, setFontSize],
  );
  return (
    <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePreferences(): PreferencesValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences va usato dentro PreferencesProvider');
  return ctx;
}
