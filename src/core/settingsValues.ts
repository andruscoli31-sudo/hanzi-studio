// Valori delle Impostazioni: validazione, profili, facce delle carte, ripristino e ricerca, come nella vecchia app. Funzioni pure.
import { SETTINGS, SETTINGS_BY_KEY } from './settingsRegistry';
import type { SettingEntry, SettingSection } from './settingsRegistry';

/** Versioni delle carte, nell'ordine di sblocco predefinito. */
export const SKILLS = ['recognition', 'production', 'pinyin', 'listening'] as const;
export type Skill = (typeof SKILLS)[number];

/** Campi che si possono mostrare sul fronte o sul retro di una carta. */
export const FACE_FIELDS = ['snd', 'py', 'it', 'ex', 'img', 'note'] as const;
export type FaceField = (typeof FACE_FIELDS)[number];

/** Cosa può stare sul fronte di ogni versione (il resto solo sul retro). */
export const FRONT_OK: Record<Skill, readonly FaceField[]> = {
  recognition: ['snd', 'img'],
  production: ['img'],
  pinyin: ['img'],
  listening: ['img'],
};

export interface Face {
  front: FaceField[];
  back: FaceField[];
}

export type FaceMap = Record<Skill, Face>;

/** Facce consigliate per ogni versione. */
export const FACE_DEFAULTS: FaceMap = {
  recognition: { front: ['snd'], back: ['snd', 'py', 'it', 'ex', 'img'] },
  production: { front: [], back: ['snd', 'py', 'it'] },
  pinyin: { front: [], back: ['snd', 'py'] },
  listening: { front: [], back: ['snd', 'py', 'it'] },
};

/** Profili: cambiano insieme i valori del ripasso. */
export const PROFILE_KEYS = [
  'newPerDay',
  'revPerDay',
  'ret',
  'mixEvery',
  'sessionMax',
  'skillGap',
] as const;
export type ProfileKey = (typeof PROFILE_KEYS)[number];
export type ProfileId = 'consigliato' | 'intensivo' | 'rilassato' | 'ripasso' | 'custom';

export const PROFILES: Record<
  Exclude<ProfileId, 'custom'>,
  Record<ProfileKey, number>
> = {
  consigliato: {
    newPerDay: 10,
    revPerDay: 100,
    ret: 0.9,
    mixEvery: 3,
    sessionMax: 0,
    skillGap: 1,
  },
  intensivo: {
    newPerDay: 20,
    revPerDay: 300,
    ret: 0.92,
    mixEvery: 2,
    sessionMax: 0,
    skillGap: 1,
  },
  rilassato: {
    newPerDay: 5,
    revPerDay: 60,
    ret: 0.85,
    mixEvery: 4,
    sessionMax: 20,
    skillGap: 2,
  },
  ripasso: {
    newPerDay: 0,
    revPerDay: 300,
    ret: 0.9,
    mixEvery: 3,
    sessionMax: 0,
    skillGap: 1,
  },
};

/** Voci del ripasso con effetto, mostrate nel pannello compatto: le altre della sezione non sono ancora collegate. */
export const REVIEW_PANEL_KEYS: readonly string[] = ['newPerDay', 'hskAuto'];

/** Valore consigliato di una voce (copia: le modifiche non toccano il registro). */
export function defaultOf(entry: SettingEntry): unknown {
  return clone(entry.def);
}

export function clone<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * Valore pulito e nei limiti, o undefined se non è valido (come `setValid` della vecchia app).
 * Il valore sbagliato non sovrascrive mai quello salvato.
 */
export function cleanValue(entry: SettingEntry, raw: unknown): unknown {
  const isArr = Array.isArray(raw);
  switch (entry.t) {
    case 'num': {
      if (raw === '' || raw == null) return undefined;
      const n = Number(raw);
      return Number.isFinite(n)
        ? clamp(Math.round(n), entry.min ?? -Infinity, entry.max ?? Infinity)
        : undefined;
    }
    case 'range': {
      const n = Number(raw);
      if (!Number.isFinite(n)) return undefined;
      const step = entry.step ?? 1;
      const snapped = Math.round(n / step) * step;
      return Number(
        clamp(snapped, entry.min ?? -Infinity, entry.max ?? Infinity).toFixed(2),
      );
    }
    case 'sel': {
      const found = entry.o?.find((o) => String(o) === String(raw));
      return found === undefined ? undefined : found;
    }
    case 'bool':
      return raw ? 1 : 0;
    case 'order':
      return isArr &&
        (raw as string[]).length === SKILLS.length &&
        SKILLS.every((k) => (raw as string[]).includes(k))
        ? [...(raw as string[])]
        : undefined;
    case 'skills':
      return isArr ? SKILLS.filter((k) => (raw as string[]).includes(k)) : undefined;
    case 'multi':
      return isArr
        ? (entry.o ?? []).filter((k) => (raw as string[]).includes(String(k)))
        : undefined;
    case 'cats':
      return isArr
        ? (raw as unknown[]).filter((c): c is string => typeof c === 'string')
        : undefined;
    case 'face': {
      const sk = entry.k.split('.')[1] as Skill;
      if (!raw || typeof raw !== 'object') return undefined;
      const face = raw as { front?: unknown; back?: unknown };
      if (!Array.isArray(face.front) || !Array.isArray(face.back)) return undefined;
      const front = face.front as string[];
      const back = face.back as string[];
      return {
        front: FRONT_OK[sk].filter((f) => front.includes(f)),
        back: FACE_FIELDS.filter((f) => back.includes(f)),
      };
    }
    case 'key':
      return typeof raw === 'string' && raw && raw.length <= 20 ? raw : undefined;
    case 'voice':
    case 'text':
      return typeof raw === 'string' ? raw : undefined;
    case 'flt':
      return raw && typeof raw === 'object' ? clone(raw) : undefined;
  }
}

/** Legge un valore salvato: pulito, o il consigliato se manca o non è valido. */
export function readValue(entry: SettingEntry, stored: unknown): unknown {
  const c = stored === undefined ? undefined : cleanValue(entry, stored);
  return c === undefined ? defaultOf(entry) : c;
}

/** Tutti i valori: il consigliato per le voci mancanti. */
export function readAll(stored: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const e of SETTINGS) out[e.k] = readValue(e, stored[e.k]);
  return out;
}

/** Profilo corrispondente ai valori del ripasso, o «custom». */
export function profileOf(values: Record<string, unknown>): ProfileId {
  for (const id of ['consigliato', 'intensivo', 'rilassato', 'ripasso'] as const) {
    if (PROFILE_KEYS.every((k) => values[k] === PROFILES[id][k])) return id;
  }
  return 'custom';
}

/** Applica un profilo: cambia i sei valori del ripasso; «custom» usa quelli personalizzati salvati. */
export function applyProfile(
  values: Record<string, unknown>,
  profile: ProfileId,
  custom: Partial<Record<ProfileKey, number>> = {},
): Record<string, unknown> {
  const source = profile === 'custom' ? custom : PROFILES[profile];
  const next = { ...values };
  for (const k of PROFILE_KEYS) {
    const entry = SETTINGS_BY_KEY.get(k);
    const c = entry && source[k] !== undefined ? cleanValue(entry, source[k]) : undefined;
    if (c !== undefined) next[k] = c;
  }
  return next;
}

/**
 * Cambia una voce. Se è un valore del ripasso, il profilo diventa «personalizzato»
 * e i valori del ripasso si ricordano come personalizzati.
 */
export function setValue(
  values: Record<string, unknown>,
  key: string,
  raw: unknown,
): { values: Record<string, unknown>; changed: boolean } {
  const entry = SETTINGS_BY_KEY.get(key);
  if (!entry) return { values, changed: false };
  const c = cleanValue(entry, raw);
  if (c === undefined) return { values, changed: false };
  return { values: { ...values, [key]: c }, changed: true };
}

/** Il profilo «personalizzato» ricorda i sei valori correnti del ripasso. */
export function customFrom(
  values: Record<string, unknown>,
): Partial<Record<ProfileKey, number>> {
  const out: Partial<Record<ProfileKey, number>> = {};
  for (const k of PROFILE_KEYS) out[k] = values[k] as number;
  return out;
}

/** Ripristina il consigliato: una sezione (e il profilo «consigliato» se è del ripasso) o tutto. */
export function resetSection(
  values: Record<string, unknown>,
  section?: SettingSection,
): Record<string, unknown> {
  const next = { ...values };
  for (const e of SETTINGS) {
    if (!section || e.s === section) next[e.k] = defaultOf(e);
  }
  return next;
}

/** Il valore è quello consigliato? Serve per la riga «Consigliato» e per nascondere il ripristino. */
export function isDefault(entry: SettingEntry, value: unknown): boolean {
  if (entry.t === 'bool') return Boolean(value) === Boolean(entry.def);
  return JSON.stringify(value) === JSON.stringify(entry.def);
}

/** Voci la cui etichetta o spiegazione contiene il testo cercato (senza maiuscole e accenti). */
export function searchEntries(
  query: string,
  label: (e: SettingEntry) => string,
  help: (e: SettingEntry) => string,
): SettingEntry[] {
  const norm = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const q = norm(query.trim());
  if (!q) return [...SETTINGS];
  return SETTINGS.filter((e) => norm(label(e)).includes(q) || norm(help(e)).includes(q));
}
