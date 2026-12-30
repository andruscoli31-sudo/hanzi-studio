// Classificazione delle chiavi della tabella `settings`: quali entrano nei backup, quali restano sul dispositivo, quali sono da decidere.
import { SETTING_TUTOR_MOMENT } from './activities';
import { SETTING_START_LEVEL } from './hskAuto';
import { SETTING_POINTS_GOAL, SETTING_POINTS_SHOW } from './points';
import { SETTING_LOOK } from './pond/shop';
import { SETTINGS, settingStorageKey } from './settingsRegistry';
import { storageKeyOf } from './settingsStorage';
import {
  SETTING_COMPETENCIES,
  SETTING_EXTRA_PER_DAY,
  SETTING_EXTRA_UPDATES_STATE,
  SETTING_GRAMMAR_ACTIVE,
  SETTING_LISTENING_VOICE,
  SETTING_MATCHING,
  SETTING_NEW_PER_DAY,
  SETTING_SESSION_MINUTES,
  SETTING_SWIPE,
  SETTING_SWIPE_MAP,
  SETTING_SWIPE_THRESHOLD,
} from './studySettings';

/**
 * - `preference`: scelta dell'utente, entra nel backup e si ripristina;
 * - `device`: dato tecnico di questo dispositivo, non esce mai;
 * - `undecided`: probabile preferenza, ma la scelta spetta al titolare. Per ora non esce.
 */
export type SettingClass = 'preference' | 'device' | 'undecided';

/** Preferenze del ripasso (`srs.*`) e dei contenuti del tutor, elencate una per una. */
const SRS_PREFERENCES = [
  SETTING_TUTOR_MOMENT,
  SETTING_POINTS_GOAL,
  SETTING_POINTS_SHOW,
  SETTING_LOOK,
  SETTING_NEW_PER_DAY,
  SETTING_START_LEVEL,
  SETTING_SESSION_MINUTES,
  SETTING_SWIPE,
  SETTING_SWIPE_THRESHOLD,
  SETTING_SWIPE_MAP,
  SETTING_COMPETENCIES,
  SETTING_EXTRA_PER_DAY,
  SETTING_EXTRA_UPDATES_STATE,
  SETTING_GRAMMAR_ACTIVE,
  SETTING_MATCHING,
  SETTING_LISTENING_VOICE,
] as const;

/** Dati tecnici del dispositivo: mai in un backup. */
export const DEVICE_SETTINGS = [
  'deviceId',
  'firstUseAt',
  'export.lastAt',
  'backup.pendingSince',
  'backup.lastAt',
  'backup.safetyCopy',
  'storage.persistRequested',
  'reminder.dismissedAt',
  'hsk.migration',
  'hsk.autoAdd.last',
  'drafts.sent',
  'sync.lastAt',
  'bridge.newsSeen',
] as const;

/** Da decidere (titolare): non entrano nel backup finché non c'è una scelta. */
export const UNDECIDED_SETTINGS = [
  'goals.writingPerDay',
  'reader.mode',
  'reader.knownThresholdDays',
  'audio.rate',
  'audio.maxTotalMB',
  'hsk.autoAdd',
  'hsk.autoAddThreshold',
  'drafts.prompt',
  'home.greeting',
  'import.hanziSrs.settings',
  // La voce dipende da quelle installate sul dispositivo; il tema vive in localStorage.
  settingStorageKey('voice'),
  settingStorageKey('theme'),
] as const;

const DEVICE = new Set<string>(DEVICE_SETTINGS);
const UNDECIDED = new Set<string>(UNDECIDED_SETTINGS);

/** Elenco esplicito delle preferenze: `srs.*` note e voci del registro `ui.settings.*`. */
export const PREFERENCE_SETTINGS: readonly string[] = [
  ...new Set([
    ...SRS_PREFERENCES,
    ...SETTINGS.map((e) => storageKeyOf(e.k)).filter((k) => k.startsWith('ui.settings.')),
  ]),
].filter((k) => !UNDECIDED.has(k) && !DEVICE.has(k));

const PREFERENCE = new Set(PREFERENCE_SETTINGS);

/** Classe di una chiave. Una chiave sconosciuta è `undecided`: non esce finché qualcuno non la classifica. */
export function classifySetting(key: string): SettingClass {
  if (DEVICE.has(key)) return 'device';
  return PREFERENCE.has(key) ? 'preference' : 'undecided';
}

/** true se la chiave entra nel backup. */
export const isBackupSetting = (key: string): boolean =>
  classifySetting(key) === 'preference';
