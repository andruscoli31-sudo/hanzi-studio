// Profili di studio (Consigliato, Intensivo, Rilassato, Solo ripasso): valori da applicare alle impostazioni e rilevamento del profilo attivo.
import type { StudySettings } from './studySettings';

export type ProfileId = 'recommended' | 'intensive' | 'relaxed' | 'reviewOnly';

export interface StudyProfile {
  id: ProfileId;
  newPerDay: number;
  /** Ripasso infinito al giorno (revisioni extra). */
  extraPerDay: number;
  /** Durata della sessione; se assente il profilo non la cambia. */
  sessionMinutes?: number;
  /** Ritenzione obiettivo indicata dal profilo. Oggi NON è applicata: il calcolo usa ancora il valore predefinito. */
  retentionPercent: number;
}

export const PROFILES: readonly StudyProfile[] = [
  { id: 'recommended', newPerDay: 10, extraPerDay: 100, retentionPercent: 90 },
  { id: 'intensive', newPerDay: 20, extraPerDay: 300, retentionPercent: 92 },
  {
    id: 'relaxed',
    newPerDay: 5,
    extraPerDay: 60,
    sessionMinutes: 20,
    retentionPercent: 85,
  },
  { id: 'reviewOnly', newPerDay: 0, extraPerDay: 300, retentionPercent: 90 },
];

/** Profilo i cui valori coincidono con le impostazioni attuali, oppure null («Personalizzato»). */
export function activeProfile(
  settings: Pick<StudySettings, 'newCardsPerDay' | 'extraPerDay' | 'sessionMinutes'>,
): ProfileId | null {
  const match = PROFILES.find(
    (p) =>
      p.newPerDay === settings.newCardsPerDay &&
      p.extraPerDay === settings.extraPerDay &&
      (p.sessionMinutes === undefined || p.sessionMinutes === settings.sessionMinutes),
  );
  return match ? match.id : null;
}

/** Il patch da scrivere per applicare un profilo (la durata solo se il profilo la prevede). */
export function profilePatch(profile: StudyProfile): Partial<StudySettings> {
  return {
    newCardsPerDay: profile.newPerDay,
    extraPerDay: profile.extraPerDay,
    ...(profile.sessionMinutes !== undefined
      ? { sessionMinutes: profile.sessionMinutes }
      : {}),
  };
}
