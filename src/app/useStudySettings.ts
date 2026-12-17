// Lettura e salvataggio delle impostazioni del ripasso nella tabella delle impostazioni dell'archivio.
import { useCallback, useEffect, useState } from 'react';
import {
  SETTING_COMPETENCIES,
  SETTING_EXTRA_PER_DAY,
  SETTING_EXTRA_UPDATES_STATE,
  SETTING_NEW_PER_DAY,
  SETTING_SESSION_MINUTES,
  SETTING_SWIPE,
  SETTING_SWIPE_MAP,
  SETTING_SWIPE_THRESHOLD,
  readStudySettings,
} from '../core/studySettings';
import type { StudySettings } from '../core/studySettings';
import type { ArchiveRepository } from '../data/repository';
import { useData } from './DataContext';

/** Telefono: puntatore a tocco e schermo stretto (durata predefinita della sessione di 15 minuti). */
export function isPhone(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse) and (max-width: 820px)').matches
  );
}

const KEYS = [
  SETTING_NEW_PER_DAY,
  SETTING_SESSION_MINUTES,
  SETTING_SWIPE,
  SETTING_SWIPE_MAP,
  SETTING_SWIPE_THRESHOLD,
  SETTING_COMPETENCIES,
  SETTING_EXTRA_PER_DAY,
  SETTING_EXTRA_UPDATES_STATE,
];

export async function loadStudySettings(repo: ArchiveRepository): Promise<StudySettings> {
  const values = new Map<string, unknown>();
  await Promise.all(KEYS.map(async (k) => values.set(k, await repo.getSetting(k))));
  return readStudySettings((k) => values.get(k), isPhone());
}

export async function saveStudySettings(
  repo: ArchiveRepository,
  patch: Partial<StudySettings>,
): Promise<void> {
  if (patch.newCardsPerDay !== undefined)
    await repo.setSetting(SETTING_NEW_PER_DAY, patch.newCardsPerDay);
  if (patch.sessionMinutes !== undefined)
    await repo.setSetting(SETTING_SESSION_MINUTES, patch.sessionMinutes);
  if (patch.enableSwipe !== undefined)
    await repo.setSetting(SETTING_SWIPE, patch.enableSwipe);
  if (patch.swipeThreshold !== undefined)
    await repo.setSetting(SETTING_SWIPE_THRESHOLD, patch.swipeThreshold);
  if (patch.swipeMap !== undefined)
    await repo.setSetting(SETTING_SWIPE_MAP, patch.swipeMap);
  if (patch.competencies !== undefined)
    await repo.setSetting(SETTING_COMPETENCIES, patch.competencies);
  if (patch.extraPerDay !== undefined)
    await repo.setSetting(SETTING_EXTRA_PER_DAY, patch.extraPerDay);
  if (patch.extraUpdatesState !== undefined)
    await repo.setSetting(SETTING_EXTRA_UPDATES_STATE, patch.extraUpdatesState);
}

/** Impostazioni del ripasso; `undefined` finché non sono state lette. */
export function useStudySettings(): {
  settings: StudySettings | undefined;
  update: (patch: Partial<StudySettings>) => Promise<void>;
} {
  const { repo } = useData();
  const [settings, setSettings] = useState<StudySettings | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    void loadStudySettings(repo).then((s) => {
      if (alive) setSettings(s);
    });
    return () => {
      alive = false;
    };
  }, [repo]);

  const update = useCallback(
    async (patch: Partial<StudySettings>) => {
      // Subito sullo schermo, poi salvato: così le caselle rispondono senza attesa.
      setSettings((prev) => (prev ? { ...prev, ...patch } : prev));
      await saveStudySettings(repo, patch);
      setSettings(await loadStudySettings(repo));
    },
    [repo],
  );
  return { settings, update };
}
