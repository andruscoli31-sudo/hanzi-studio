// Calcolo della programmazione dei ripassi con ts-fsrs: puro, con orologio iniettato, uno stato per lemma e competenza.
import { createEmptyCard, fsrs, generatorParameters } from 'ts-fsrs';
import type { Card, Grade } from 'ts-fsrs';
import type { Competency, MemoryPhase, Rating, SrsState } from './model';

/**
 * Versione dei parametri salvata in ogni stato: FSRS-6 con i pesi di default di ts-fsrs, senza casualità
 * sugli intervalli (così i risultati sono ripetibili). Va cambiata se cambiano parametri o libreria.
 */
export const SRS_PARAMS_VERSION = 'fsrs6-default-nofuzz-1';

const scheduler = fsrs(generatorParameters({ enable_fuzz: false }));

export const RATING_NAMES = { 1: 'again', 2: 'hard', 3: 'good', 4: 'easy' } as const;

function toCard(state: SrsState): Card {
  return {
    due: new Date(state.due),
    stability: state.stability,
    difficulty: state.difficulty,
    elapsed_days: state.elapsedDays,
    scheduled_days: state.scheduledDays,
    learning_steps: state.learningSteps,
    reps: state.reps,
    lapses: state.lapses,
    state: state.state,
    last_review: state.lastReview ? new Date(state.lastReview) : undefined,
  };
}

export interface ScheduleContext {
  lemmaId: string;
  competency: Competency;
  /** Identificativo da dare a un nuovo stato (ignorato se lo stato esiste già). */
  newId: () => string;
}

/**
 * Nuovo stato dopo una risposta. Senza stato precedente ne crea uno a partire da una carta vuota.
 * `now` è l'orologio: nei test è fisso.
 */
export function scheduleReview(
  previous: SrsState | null,
  ctx: ScheduleContext,
  rating: Rating,
  now: Date,
): SrsState {
  const card = previous ? toCard(previous) : createEmptyCard(now);
  const next = scheduler.next(card, now, rating as Grade).card;
  const iso = now.toISOString();
  return {
    id: previous?.id ?? ctx.newId(),
    lemmaId: ctx.lemmaId,
    competency: ctx.competency,
    due: next.due.toISOString(),
    stability: next.stability,
    difficulty: next.difficulty,
    reps: next.reps,
    lapses: next.lapses,
    state: next.state as MemoryPhase,
    lastReview: next.last_review ? next.last_review.toISOString() : iso,
    paramsVersion: SRS_PARAMS_VERSION,
    learningSteps: next.learning_steps,
    scheduledDays: next.scheduled_days,
    elapsedDays: next.elapsed_days,
    createdAt: previous?.createdAt ?? iso,
    updatedAt: iso,
  };
}

/** Intervallo programmato in giorni (può essere frazionario per i passi brevi). */
export function intervalDays(state: SrsState): number {
  return (
    (new Date(state.due).getTime() - new Date(state.lastReview ?? state.due).getTime()) /
    86_400_000
  );
}
