// Registro delle Impostazioni, come nella vecchia app: sezioni, voci, valori consigliati e limiti. Generato da scripts/porting/genera-registro-impostazioni.py.

export type SettingSection =
  'cat' | 'rip' | 'ver' | 'es' | 'scr' | 'asp' | 'aud' | 'ges' | 'dati' | 'ai' | 'adv';

/** Sezioni nell'ordine della vecchia app. */
export const SETTING_SECTIONS: readonly SettingSection[] = [
  'cat',
  'rip',
  'ver',
  'es',
  'scr',
  'asp',
  'aud',
  'ges',
  'dati',
  'ai',
  'adv',
];

export type SettingType =
  | 'bool'
  | 'num'
  | 'range'
  | 'sel'
  | 'multi'
  | 'order'
  | 'face'
  | 'skills'
  | 'cats'
  | 'key'
  | 'text'
  | 'voice'
  | 'flt';

export interface SettingEntry {
  /** Chiave nel registro (es. «faces.recognition»); nello storage diventa «ui.settings.<chiave>». */
  k: string;
  s: SettingSection;
  t: SettingType;
  /** Valore consigliato. */
  def: unknown;
  min?: number;
  max?: number;
  step?: number;
  /** Valori ammessi per «sel», «multi», «order» e «face». */
  o?: readonly (string | number)[];
  /** Formato del valore mostrato (chiave in src/core/settingsFormat.ts). */
  f?: string;
}

export const SETTINGS: readonly SettingEntry[] = [
  { k: 'newPerDay', s: 'rip', t: 'num', def: 10, min: 0, max: 500 },
  { k: 'revPerDay', s: 'rip', t: 'num', def: 100, min: 0, max: 5000 },
  {
    k: 'ret',
    s: 'rip',
    t: 'range',
    def: 0.9,
    min: 0.8,
    max: 0.97,
    step: 0.01,
    f: 'percent',
  },
  { k: 'wrMax', s: 'scr', t: 'range', def: 20, min: 3, max: 60, step: 1 },
  { k: 'wrLen', s: 'scr', t: 'range', def: 8, min: 3, max: 15, step: 1, f: 'frasi' },
  {
    k: 'wrMix',
    s: 'scr',
    t: 'range',
    def: 40,
    min: 0,
    max: 100,
    step: 5,
    f: 'percentSuffix',
  },
  { k: 'wrGram', s: 'scr', t: 'range', def: 50, min: 0, max: 100, step: 5, f: 'su100' },
  { k: 'wrPanel', s: 'scr', t: 'bool', def: false },
  { k: 'tnMode', s: 'scr', t: 'sel', def: 'solo', o: ['solo', 'lettere'] },
  { k: 'rvDraw', s: 'rip', t: 'bool', def: false },
  { k: 'rvWrite', s: 'rip', t: 'bool', def: false },
  { k: 'pyReq', s: 'rip', t: 'bool', def: false },
  {
    k: 'pyReqT',
    s: 'rip',
    t: 'multi',
    def: ['listening', 'pinyin'],
    o: ['listening', 'pinyin'],
  },
  { k: 'infMode', s: 'rip', t: 'sel', def: 'cal', o: ['cal', 'rnd'] },
  { k: 'flt', s: 'rip', t: 'flt', def: { h: [], st: [], ty: [], ap: [], g: [], c: [] } },
  { k: 'hskAuto', s: 'rip', t: 'bool', def: true },
  { k: 'mixEvery', s: 'rip', t: 'num', def: 3, min: 1, max: 10 },
  { k: 'spacing', s: 'rip', t: 'num', def: 4, min: 0, max: 20 },
  {
    k: 'skillOrder',
    s: 'rip',
    t: 'order',
    def: ['recognition', 'production', 'pinyin', 'listening'],
  },
  { k: 'skillGap', s: 'rip', t: 'num', def: 1, min: 1, max: 30 },
  { k: 'dayStart', s: 'rip', t: 'sel', def: 4, o: [0, 1, 2, 3, 4, 5, 6] },
  { k: 'sessionMax', s: 'rip', t: 'num', def: 0, min: 0, max: 180 },
  { k: 'excl', s: 'rip', t: 'cats', def: [] },
  {
    k: 'skills',
    s: 'ver',
    t: 'skills',
    def: ['recognition', 'production', 'pinyin', 'listening'],
  },
  {
    k: 'faces.recognition',
    s: 'ver',
    t: 'face',
    def: { front: ['snd'], back: ['snd', 'py', 'it', 'ex', 'img'] },
  },
  {
    k: 'faces.production',
    s: 'ver',
    t: 'face',
    def: { front: [], back: ['snd', 'py', 'it'] },
  },
  { k: 'faces.pinyin', s: 'ver', t: 'face', def: { front: [], back: ['snd', 'py'] } },
  {
    k: 'faces.listening',
    s: 'ver',
    t: 'face',
    def: { front: [], back: ['snd', 'py', 'it'] },
  },
  { k: 'imgAuto', s: 'ver', t: 'bool', def: 1 },
  {
    k: 'imgOffline',
    s: 'ver',
    t: 'range',
    def: 10,
    min: 5,
    max: 30,
    step: 5,
    f: 'immagini',
  },
  {
    k: 'types',
    s: 'es',
    t: 'multi',
    def: ['match', 'py', 'tone', 'tr', 'sent'],
    o: ['match', 'py', 'tone', 'tr', 'sent'],
  },
  { k: 'hskZoom', s: 'asp', t: 'sel', def: 'm', o: ['s', 'm', 'l'] },
  { k: 'sounds', s: 'es', t: 'bool', def: 1 },
  { k: 'choices', s: 'es', t: 'num', def: 3, min: 1, max: 5 },
  { k: 'exTime', s: 'es', t: 'num', def: 0, min: 0, max: 120 },
  { k: 'flashMs', s: 'es', t: 'num', def: 600, min: 200, max: 3000 },
  { k: 'ro.max', s: 'es', t: 'range', def: 8, min: 3, max: 15, step: 1, f: 'parole' },
  { k: 'ro.decoys', s: 'es', t: 'range', def: 0, min: 0, max: 4, step: 1, f: 'esche' },
  { k: 'ro.py', s: 'es', t: 'bool', def: 1 },
  { k: 'ro.it', s: 'es', t: 'bool', def: 1 },
  { k: 'theme', s: 'asp', t: 'sel', def: 'auto', o: ['auto', 'light', 'dark'] },
  {
    k: 'accent',
    s: 'asp',
    t: 'sel',
    def: 'rosso',
    o: ['rosso', 'blu', 'verde', 'viola', 'arancio', 'ardesia'],
  },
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
  { k: 'density', s: 'asp', t: 'sel', def: 'comoda', o: ['comoda', 'compatta'] },
  { k: 'motion', s: 'asp', t: 'sel', def: 'auto', o: ['auto', 'ridotte'] },
  { k: 'tones', s: 'asp', t: 'sel', def: 'std', o: ['std', 'alto', 'off'] },
  { k: 'voice', s: 'aud', t: 'voice', def: '' },
  { k: 'rate', s: 'aud', t: 'range', def: 1, min: 0.5, max: 1.2, step: 0.1, f: 'speed' },
  { k: 'autoplay', s: 'aud', t: 'sel', def: 'off', o: ['off', 'front', 'back'] },
  { k: 'gest.lb', s: 'ges', t: 'sel', def: 1, o: [1, 2, 3, 4] },
  { k: 'gest.lt', s: 'ges', t: 'sel', def: 2, o: [1, 2, 3, 4] },
  { k: 'gest.rb', s: 'ges', t: 'sel', def: 3, o: [1, 2, 3, 4] },
  { k: 'gest.rt', s: 'ges', t: 'sel', def: 4, o: [1, 2, 3, 4] },
  { k: 'swipe', s: 'ges', t: 'range', def: 90, min: 50, max: 160, step: 10, f: 'px' },
  { k: 'keys.1', s: 'ges', t: 'key', def: 'ArrowLeft' },
  { k: 'keys.2', s: 'ges', t: 'key', def: 'ArrowDown' },
  { k: 'keys.3', s: 'ges', t: 'key', def: 'ArrowRight' },
  { k: 'keys.4', s: 'ges', t: 'key', def: 'ArrowUp' },
  { k: 'keys.flip', s: 'ges', t: 'key', def: ' ' },
  { k: 'keys.undo', s: 'ges', t: 'key', def: 'z' },
  { k: 'vibrate', s: 'ges', t: 'bool', def: 1 },
  { k: 'prompt', s: 'ai', t: 'text', def: '' },
  { k: 'aiFmt', s: 'ai', t: 'sel', def: 'full', o: ['full', 'zh'] },
];

export const SETTINGS_BY_KEY: ReadonlyMap<string, SettingEntry> = new Map(
  SETTINGS.map((e) => [e.k, e]),
);

/** Chiave di storage di una voce. */
export const settingStorageKey = (k: string): string => `ui.settings.${k}`;
