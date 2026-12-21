// Valori delle Impostazioni (registro della vecchia app) condivisi nell'app: caricati dall'archivio, cambiati con validazione e profili.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useData } from './DataContext';
import { ARCHIVE_RESTORED_EVENT } from './safetyCopy';
import { useTheme } from './ThemeProvider';
import { SETTINGS, SETTINGS_BY_KEY } from '../core/settingsRegistry';
import type { SettingSection } from '../core/settingsRegistry';
import {
  PROFILE_KEYS,
  applyProfile,
  cleanValue,
  customFrom,
  readAll,
  resetSection,
  profileOf,
} from '../core/settingsValues';
import type { ProfileId, ProfileKey } from '../core/settingsValues';
import {
  SETTING_CUSTOM_PROFILE,
  SETTING_PROFILE,
  SettingsContext,
} from './settingsContext';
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
  const [profile, setProfile] = useState<ProfileId>('consigliato');

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const loaded: Record<string, unknown> = {};
      for (const key of storageKeysToLoad()) loaded[key] = await repo.getSetting(key);
      const p = (await repo.getSetting<ProfileId>(SETTING_PROFILE)) ?? 'consigliato';
      if (!alive) return;
      setStored(loaded);
      setProfile(p);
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

  /** Scrive una voce (già pulita) sia nello stato sia nell'archivio, con il suo posto. */
  const persist = useCallback(
    async (
      entries: [string, unknown][],
      nextProfile?: ProfileId,
      custom?: Partial<Record<ProfileKey, number>>,
    ) => {
      let next = stored ?? {};
      for (const [k, v] of entries) next = writeEntry(k, v, next);
      setStored(next);
      for (const [k] of entries) {
        const sk = storageKeyOf(k);
        await repo.setSetting(sk, next[sk]);
      }
      if (nextProfile !== undefined) {
        setProfile(nextProfile);
        await repo.setSetting(SETTING_PROFILE, nextProfile);
      }
      if (custom) await repo.setSetting(SETTING_CUSTOM_PROFILE, custom);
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
      const entries: [string, unknown][] = [[key, clean]];
      const isRipasso = (PROFILE_KEYS as readonly string[]).includes(key);
      if (isRipasso) {
        const nextValues = { ...values, [key]: clean };
        await persist(entries, 'custom', customFrom(nextValues));
      } else {
        await persist(entries);
      }
    },
    [values, persist, setPreference],
  );

  const applyProfileAction = useCallback(
    async (p: ProfileId) => {
      if (!values) return;
      const custom =
        (await repo.getSetting<Partial<Record<ProfileKey, number>>>(
          SETTING_CUSTOM_PROFILE,
        )) ?? customFrom(values);
      const next = applyProfile(values, p, custom);
      const entries: [string, unknown][] = PROFILE_KEYS.map((k) => [k, next[k]]);
      await persist(entries, p);
    },
    [values, persist, repo],
  );

  const resetAction = useCallback(
    async (section?: SettingSection) => {
      if (!values) return;
      const next = resetSection(values, section);
      const entries: [string, unknown][] = SETTINGS.filter(
        (e) => !section || e.s === section,
      ).map((e) => [e.k, next[e.k]]);
      const touchesProfile = !section || section === 'rip';
      await persist(entries, touchesProfile ? 'consigliato' : undefined);
    },
    [values, persist],
  );

  const ctxValue: SettingsValues = {
    values,
    profile: values ? (profileOf(values) === 'custom' ? 'custom' : profile) : profile,
    set,
    applyProfile: applyProfileAction,
    resetSection: resetAction,
  };
  return <SettingsContext.Provider value={ctxValue}>{children}</SettingsContext.Provider>;
}
