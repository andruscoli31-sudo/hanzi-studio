// Sfide della settimana e traguardi sulle parole consolidate. Funzioni pure: si calcolano dalle risposte, non si salvano.
import { addDays, dayDate } from './day';
import type { Competency } from './model';
import type { Scored } from './points';

export const CHALLENGE_IDS = [
  'reading',
  'writing',
  'hard',
  'goalDays',
  'recall',
  'grammar',
  'listening',
  'production',
] as const;
export type ChallengeId = (typeof CHALLENGE_IDS)[number];

/** Limiti: anche dopo settimane molto piene o vuote la sfida resta raggiungibile. Nessuna chiede parole nuove. */
const RANGE: Record<ChallengeId, { min: number; max: number }> = {
  reading: { min: 1, max: 6 },
  writing: { min: 10, max: 80 },
  hard: { min: 5, max: 40 },
  goalDays: { min: 2, max: 6 },
  recall: { min: 20, max: 200 },
  grammar: { min: 2, max: 10 },
  listening: { min: 10, max: 100 },
  production: { min: 3, max: 30 },
};

const COMPETENCY_OF: Partial<Record<ChallengeId, Competency>> = {
  writing: 'writing',
  recall: 'recall',
  listening: 'listening',
  production: 'production',
};

export const CHALLENGES_PER_WEEK = 3;
/** Un po' più della media delle ultime settimane. */
const STRETCH = 1.15;
const WEEKS = 4;

/** Lunedì della settimana di un giorno. */
export function weekStart(day: string): string {
  return addDays(day, -((dayDate(day).getDay() + 6) % 7));
}

export interface ChallengeInput {
  day: string;
  scored: readonly Scored[];
  /** Giorni con l'obiettivo raggiunto. */
  goalDays: readonly string[];
  /** Competenze attive: una modalità spenta non diventa una sfida. */
  competencies: readonly Competency[];
}

export interface Challenge {
  id: ChallengeId;
  target: number;
  value: number;
  done: boolean;
}

function counter({ scored, goalDays }: ChallengeInput) {
  const matches: Record<Exclude<ChallengeId, 'goalDays'>, (s: Scored) => boolean> = {
    reading: (s) => s.key === 'reading',
    writing: (s) => s.key === 'writing',
    hard: (s) => s.hard && s.rating !== null && s.rating >= 3,
    recall: (s) => s.key === 'recall',
    grammar: (s) => s.key === 'grammar' || s.key === 'formula',
    listening: (s) => s.key === 'listening' || s.key === 'dictation',
    production: (s) => s.key === 'production',
  };
  return (id: ChallengeId, from: string, to: string) =>
    id === 'goalDays'
      ? goalDays.filter((d) => d >= from && d < to).length
      : scored.filter((s) => s.day >= from && s.day < to && matches[id](s)).length;
}

/** Tre sfide, uguali per tutta la settimana e diverse da quelle della settimana prima. */
export function weeklyChallenges(input: ChallengeInput): Challenge[] {
  const start = weekStart(input.day);
  const end = addDays(start, 7);
  const count = counter(input);
  const studied = Array.from({ length: WEEKS }, (_, i) => addDays(start, -7 * (i + 1)))
    .filter((from) => input.scored.some((s) => s.day >= from && s.day < addDays(from, 7)))
    .map((from) => [from, addDays(from, 7)] as const);
  const past = (id: ChallengeId) =>
    studied.reduce((n, [from, to]) => n + count(id, from, to), 0) /
    Math.max(1, studied.length);

  const available = CHALLENGE_IDS.filter((id) => {
    const competency = COMPETENCY_OF[id];
    if (competency) return input.competencies.includes(competency);
    // Senza parole difficili nelle ultime settimane non c'è niente da recuperare.
    return id !== 'hard' || past(id) > 0;
  });
  const week = Math.round(dayDate(start).getTime() / (7 * 86_400_000));
  const picked = Array.from(
    { length: Math.min(CHALLENGES_PER_WEEK, available.length) },
    (_, i) => available[(week * CHALLENGES_PER_WEEK + i) % available.length],
  );
  return picked.map((id) => {
    const { min, max } = RANGE[id];
    const raw = past(id) * STRETCH;
    const round = raw > 20 ? Math.round(raw / 5) * 5 : Math.ceil(raw - 1e-9);
    const target = Math.min(max, Math.max(min, round));
    const value = count(id, start, end);
    return { id, target, value, done: value >= target };
  });
}

/** Parole consolidate: traguardi larghi, dal primo giorno a tutta la lista HSK. */
export const MILESTONES = [
  10, 25, 50, 100, 200, 350, 500, 750, 1000, 1500, 2000, 3000, 4000, 5500, 7500, 11000,
] as const;

export interface MilestoneProgress {
  /** Traguardi raggiunti: contano sul numero più alto mai avuto, quindi non si perdono. */
  reached: number[];
  next: number | null;
  missing: number;
}

export function milestones(consolidated: number, best: number): MilestoneProgress {
  const top = Math.max(consolidated, best);
  const next = MILESTONES.find((m) => m > top) ?? null;
  return {
    reached: MILESTONES.filter((m) => m <= top),
    next,
    missing: next === null ? 0 : next - consolidated,
  };
}
