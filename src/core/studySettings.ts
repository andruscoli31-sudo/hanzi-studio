// Impostazioni del ripasso (nuovi lemmi al giorno, durata, modalità attive, swipe): valori predefiniti e limiti.
import { COMPETENCIES } from './model';
import type { Competency } from './model';

export const SETTING_NEW_PER_DAY = 'srs.newCardsPerDay';
export const SETTING_SESSION_MINUTES = 'srs.sessionMinutes';
export const SETTING_SWIPE = 'srs.enableSwipe';
export const SETTING_COMPETENCIES = 'srs.competencies';

export const NEW_PER_DAY = { min: 1, max: 50, default: 10 } as const;
export const SESSION_MINUTES = { min: 5, max: 60 } as const;

export interface StudySettings {
  newCardsPerDay: number;
  sessionMinutes: number;
  enableSwipe: boolean;
  /** Modalità attive. */
  competencies: Competency[];
}

/** Durata predefinita: 15 minuti sul telefono, 30 altrove. */
export function defaultSessionMinutes(isPhone: boolean): number {
  return isPhone ? 15 : 30;
}

export function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Tiene solo le competenze note, nell'ordine standard; se ne resta nessuna le riattiva tutte. */
export function cleanCompetencies(value: unknown): Competency[] {
  const list = Array.isArray(value) ? value : [];
  const kept = COMPETENCIES.filter((c) => list.includes(c));
  return kept.length ? kept : [...COMPETENCIES];
}

export function readStudySettings(
  get: (key: string) => unknown,
  isPhone: boolean,
): StudySettings {
  return {
    newCardsPerDay: clampInt(
      get(SETTING_NEW_PER_DAY),
      NEW_PER_DAY.min,
      NEW_PER_DAY.max,
      NEW_PER_DAY.default,
    ),
    sessionMinutes: clampInt(
      get(SETTING_SESSION_MINUTES),
      SESSION_MINUTES.min,
      SESSION_MINUTES.max,
      defaultSessionMinutes(isPhone),
    ),
    enableSwipe: get(SETTING_SWIPE) === true,
    competencies: cleanCompetencies(get(SETTING_COMPETENCIES)),
  };
}
