// Registro delle Impostazioni: sezioni, voci, valori consigliati e limiti. Regola: qui entra solo una voce che ha già un effetto nell'app.

export type SettingSection = 'rip' | 'asp' | 'aud' | 'ges' | 'ai';

/** Sezioni nell'ordine in cui si mostrano. */
export const SETTING_SECTIONS: readonly SettingSection[] = [
  'rip',
  'asp',
  'aud',
  'ges',
  'ai',
];

export type SettingType = 'bool' | 'num' | 'range' | 'sel' | 'text' | 'voice';

export interface SettingEntry {
  /** Chiave nel registro (es. «gest.lb»); nello storage diventa «ui.settings.<chiave>». */
  k: string;
  s: SettingSection;
  t: SettingType;
  /** Valore consigliato. */
  def: unknown;
  min?: number;
  max?: number;
  step?: number;
  /** Valori ammessi per «sel». */
  o?: readonly (string | number)[];
  /** Formato del valore mostrato (chiave in src/core/settingsFormat.ts). */
  f?: string;
}

export const SETTINGS: readonly SettingEntry[] = [
  { k: 'newPerDay', s: 'rip', t: 'num', def: 10, min: 0, max: 500 },
  { k: 'revPerDay', s: 'rip', t: 'num', def: 100, min: 0, max: 5000 },
  { k: 'hskAuto', s: 'rip', t: 'bool', def: true },
  { k: 'theme', s: 'asp', t: 'sel', def: 'auto', o: ['auto', 'light', 'dark'] },
  {
    k: 'zhSize',
    s: 'asp',
    t: 'range',
    def: 1,
    min: 0.7,
    max: 1.5,
    step: 0.1,
    f: 'percent',
  },
  { k: 'tones', s: 'asp', t: 'sel', def: 'std', o: ['std', 'off'] },
  { k: 'motion', s: 'asp', t: 'sel', def: 'auto', o: ['auto', 'ridotte'] },
  { k: 'mascot', s: 'asp', t: 'bool', def: 1 },
  { k: 'mascotMotion', s: 'asp', t: 'bool', def: 1 },
  { k: 'voice', s: 'aud', t: 'voice', def: '' },
  { k: 'rate', s: 'aud', t: 'range', def: 1, min: 0.5, max: 1.2, step: 0.1, f: 'speed' },
  { k: 'autoplay', s: 'aud', t: 'sel', def: 'off', o: ['off', 'front', 'back'] },
  { k: 'sounds', s: 'aud', t: 'bool', def: 1 },
  { k: 'gest.lb', s: 'ges', t: 'sel', def: 1, o: [1, 2, 3, 4] },
  { k: 'gest.lt', s: 'ges', t: 'sel', def: 2, o: [1, 2, 3, 4] },
  { k: 'gest.rb', s: 'ges', t: 'sel', def: 3, o: [1, 2, 3, 4] },
  { k: 'gest.rt', s: 'ges', t: 'sel', def: 4, o: [1, 2, 3, 4] },
  { k: 'swipe', s: 'ges', t: 'range', def: 90, min: 50, max: 160, step: 10, f: 'px' },
  { k: 'prompt', s: 'ai', t: 'text', def: '' },
];

export const SETTINGS_BY_KEY: ReadonlyMap<string, SettingEntry> = new Map(
  SETTINGS.map((e) => [e.k, e]),
);

/** Chiave di storage di una voce. */
export const settingStorageKey = (k: string): string => `ui.settings.${k}`;
