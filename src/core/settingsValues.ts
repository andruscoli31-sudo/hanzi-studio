// Valori delle Impostazioni: validazione, ripristino e ricerca. Funzioni pure.
import { SETTINGS } from './settingsRegistry';
import type { SettingEntry, SettingSection } from './settingsRegistry';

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
    case 'voice':
    case 'text':
      return typeof raw === 'string' ? raw : undefined;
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

/** Ripristina il consigliato: una sezione o tutto. */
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
