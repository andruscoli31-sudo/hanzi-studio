// Valori delle Impostazioni condivisi nell'app: caricati dall'archivio, cambiati con validazione e applicati subito alla pagina.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useData } from './DataContext';
import { ARCHIVE_RESTORED_EVENT } from './safetyCopy';
import { useTheme } from './ThemeProvider';
import { SETTINGS, SETTINGS_BY_KEY } from '../core/settingsRegistry';
import type { SettingSection } from '../core/settingsRegistry';
import { cleanValue, readAll, resetSection } from '../core/settingsValues';
import { applyLook } from './look';
import { SettingsContext } from './settingsContext';
import type { SettingsValues } from './settingsContext';
import {
  rawFromStorage,
  storageKeysToLoad,
  writeEntry,
  storageKeyOf,
} from '../core/settingsStorage';

export function SettingsValuesProvider({ children }: { children: ReactNode }) {
  const { repo } = useData();
  const { preference, setPreference } = useTheme();
  const [stored, setStored] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const loaded: Record<string, unknown> = {};
      for (const key of storageKeysToLoad()) loaded[key] = await repo.getSetting(key);
      if (!alive) return;
      setStored(loaded);
    };
    const onRestored = () => void load();
    void load();
    // Un ripristino può cambiare le preferenze salvate: si rileggono.
    window.addEventListener(ARCHIVE_RESTORED_EVENT, onRestored);
    return () => {
      alive = false;
      window.removeEventListener(ARCHIVE_RESTORED_EVENT, onRestored);
    };
  }, [repo]);

  const values = useMemo(() => {
    if (!stored) return null;
    const grezzi: Record<string, unknown> = {};
    for (const e of SETTINGS) grezzi[e.k] = rawFromStorage(e.k, stored);
    // Il tema è quello dell'app (ThemeProvider): «auto» della vecchia app è «system».
    grezzi.theme = preference === 'system' ? 'auto' : preference;
    return readAll(grezzi);
  }, [stored, preference]);

  useEffect(() => {
    if (values) applyLook(values);
  }, [values]);

  /** Scrive una voce (già pulita) sia nello stato sia nell'archivio, con il suo posto. */
  const persist = useCallback(
    async (entries: [string, unknown][]) => {
      let next = stored ?? {};
      for (const [k, v] of entries) next = writeEntry(k, v, next);
      setStored(next);
      for (const [k] of entries) {
        const sk = storageKeyOf(k);
        await repo.setSetting(sk, next[sk]);
      }
    },
    [repo, stored],
  );

  const set = useCallback(
    async (key: string, raw: unknown) => {
      const entry = SETTINGS_BY_KEY.get(key);
      if (!entry || !values) return;
      const clean = cleanValue(entry, raw);
      if (clean === undefined) return;
      if (key === 'theme') {
        setPreference(clean === 'auto' ? 'system' : (clean as 'light' | 'dark'));
        return;
      }
      await persist([[key, clean]]);
    },
    [values, persist, setPreference],
  );

  const resetAction = useCallback(
    async (section?: SettingSection) => {
      if (!values) return;
      const next = resetSection(values, section);
      const entries: [string, unknown][] = SETTINGS.filter(
        (e) => !section || e.s === section,
      ).map((e) => [e.k, next[e.k]]);
      await persist(entries);
    },
    [values, persist],
  );

  const ctxValue: SettingsValues = {
    values,
    set,
    resetSection: resetAction,
  };
  return <SettingsContext.Provider value={ctxValue}>{children}</SettingsContext.Provider>;
}
