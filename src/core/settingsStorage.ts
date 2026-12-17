// Dove vive ogni voce delle Impostazioni: la chiave esistente quando la nuova app ne ha già una (una sola sorgente), altrimenti «ui.settings.<voce>».
import { SETTINGS_BY_KEY, settingStorageKey } from './settingsRegistry';
import type { SwipeDirection } from './gesture';

/** Voci del registro che la nuova app salva già con un'altra chiave. */
export const MAPPED_STORAGE: Record<string, string> = {
  newPerDay: 'srs.newCardsPerDay',
  swipe: 'srs.swipeThreshold',
  hskAuto: 'hsk.autoAdd',
  rate: 'audio.rate',
  prompt: 'drafts.prompt',
};

/** Le quattro direzioni dello swipe (voci «gest.*») stanno nella mappa `srs.swipeGestures`. */
export const GESTURE_DIRECTION: Record<string, SwipeDirection> = {
  'gest.lb': 'lb',
  'gest.lt': 'lt',
  'gest.rb': 'rb',
  'gest.rt': 'rt',
};
export const SWIPE_MAP_KEY = 'srs.swipeGestures';

/** Chiave di storage di una voce. */
export function storageKeyOf(k: string): string {
  if (GESTURE_DIRECTION[k]) return SWIPE_MAP_KEY;
  return MAPPED_STORAGE[k] ?? settingStorageKey(k);
}

/** Valore grezzo per una voce, dal valore salvato sotto la sua chiave. */
export function rawFromStorage(k: string, stored: Record<string, unknown>): unknown {
  const direction = GESTURE_DIRECTION[k];
  if (direction) {
    const map = stored[SWIPE_MAP_KEY] as
      Partial<Record<SwipeDirection, number>> | undefined;
    return map?.[direction];
  }
  return stored[storageKeyOf(k)];
}

/** Scrive una voce nel suo posto: per le direzioni dello swipe aggiorna la mappa intera. */
export function writeEntry(
  k: string,
  value: unknown,
  stored: Record<string, unknown>,
): Record<string, unknown> {
  const direction = GESTURE_DIRECTION[k];
  if (direction) {
    const current = (stored[SWIPE_MAP_KEY] ?? {}) as Record<string, unknown>;
    return { ...stored, [SWIPE_MAP_KEY]: { ...current, [direction]: value } };
  }
  return { ...stored, [storageKeyOf(k)]: value };
}

/** Tutte le chiavi da leggere per le voci del registro. */
export function storageKeysToLoad(): string[] {
  const keys = new Set<string>([SWIPE_MAP_KEY]);
  for (const e of SETTINGS_BY_KEY.values()) keys.add(storageKeyOf(e.k));
  return [...keys];
}
