// Impostazioni del ripasso (nuovi lemmi al giorno, durata, modalità attive, swipe): valori predefiniti e limiti.
import { COMPETENCIES } from './model';
import type { Competency } from './model';
import { SWIPE_THRESHOLD, cleanSwipeMap } from './gesture';
import type { SwipeMap } from './gesture';

export const SETTING_NEW_PER_DAY = 'srs.newCardsPerDay';
/** Tetto dei ripassi al giorno (la chiave è quella del registro delle Impostazioni): 0 = nessun limite. */
export const SETTING_REVIEWS_PER_DAY = 'ui.settings.revPerDay';
export const SETTING_SESSION_MINUTES = 'srs.sessionMinutes';
export const SETTING_SWIPE = 'srs.enableSwipe';
/** Swipe (R1): soglia in pixel e voto di ciascuna delle quattro direzioni diagonali. */
export const SETTING_SWIPE_THRESHOLD = 'srs.swipeThreshold';
export const SETTING_SWIPE_MAP = 'srs.swipeGestures';
export const SETTING_COMPETENCIES = 'srs.competencies';
/** Ripasso infinito (fase 6): revisioni extra al giorno e se aggiornano lo stato SRS (decisione A: no). */
export const SETTING_EXTRA_PER_DAY = 'srs.extraPerDay';
export const SETTING_EXTRA_UPDATES_STATE = 'srs.extraUpdatesState';
/** Accoppiamenti nel ripasso: acceso di default. */
export const SETTING_MATCHING = 'srs.matching';
/** Ascolto con la voce sintetica dove manca un audio importato: acceso di default. */
export const SETTING_LISTENING_VOICE = 'srs.listeningVoice';
/** Schede di grammatica messe o tolte dallo studio: id → sì/no (vedi `isGrammarActive`). */
export const SETTING_GRAMMAR_ACTIVE = 'srs.grammarActive';

export const NEW_PER_DAY = { min: 0, max: 500, default: 10 } as const;
export const REVIEWS_PER_DAY = { min: 0, max: 5000, default: 100 } as const;
export const SESSION_MINUTES = { min: 5, max: 60 } as const;
export const EXTRA_PER_DAY = { min: 0, max: 500, default: 50 } as const;

export interface StudySettings {
  newCardsPerDay: number;
  /** Ripassi al giorno nella sessione di oggi: 0 = nessun limite. */
  reviewsPerDay: number;
  sessionMinutes: number;
  /** Swipe sulla scheda: acceso di default (spento solo se l'utente lo ha spento). */
  enableSwipe: boolean;
  /** Spostamento orizzontale minimo dello swipe, in pixel (quello verticale è i 2/3). */
  swipeThreshold: number;
  /** Voto di ogni direzione dello swipe. */
  swipeMap: SwipeMap;
  /** Modalità attive. */
  competencies: Competency[];
  /** Revisioni extra (ripasso infinito) al giorno. */
  extraPerDay: number;
  /** Se vero, le revisioni extra aggiornano lo stato SRS come quelle regolari. Predefinito: falso. */
  extraUpdatesState: boolean;
  /** Giri di accoppiamento nel ripasso (circa il 15% dei passaggi). Predefinito: acceso. */
  matching: boolean;
  /** Ascolto con la voce sintetica dove manca un audio importato. Predefinito: acceso. */
  listeningVoice: boolean;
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
    reviewsPerDay: clampInt(
      get(SETTING_REVIEWS_PER_DAY),
      REVIEWS_PER_DAY.min,
      REVIEWS_PER_DAY.max,
      REVIEWS_PER_DAY.default,
    ),
    sessionMinutes: clampInt(
      get(SETTING_SESSION_MINUTES),
      SESSION_MINUTES.min,
      SESSION_MINUTES.max,
      defaultSessionMinutes(isPhone),
    ),
    enableSwipe: get(SETTING_SWIPE) !== false,
    swipeThreshold: clampInt(
      get(SETTING_SWIPE_THRESHOLD),
      SWIPE_THRESHOLD.min,
      SWIPE_THRESHOLD.max,
      SWIPE_THRESHOLD.default,
    ),
    swipeMap: cleanSwipeMap(get(SETTING_SWIPE_MAP)),
    competencies: cleanCompetencies(get(SETTING_COMPETENCIES)),
    extraPerDay: clampInt(
      get(SETTING_EXTRA_PER_DAY),
      EXTRA_PER_DAY.min,
      EXTRA_PER_DAY.max,
      EXTRA_PER_DAY.default,
    ),
    extraUpdatesState: get(SETTING_EXTRA_UPDATES_STATE) === true,
    matching: get(SETTING_MATCHING) !== false,
    listeningVoice: get(SETTING_LISTENING_VOICE) !== false,
  };
}
