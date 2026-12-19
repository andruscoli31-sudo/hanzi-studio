// Filtri a chip della sessione (HSK e stato): restringono i dati prima di costruire la coda. Funzioni pure.
import { COMPETENCIES } from './model';
import type { Competency, Lemma, SrsState } from './model';
import type { StudyData } from './studyQueue';
import { groupStates, knowledgeOf } from './reader';
import { CONSOLIDATED_DAYS } from './statsBoxes';

/** Livello HSK scelto: «tutti», un livello 1–9, o la fascia 7–9 (come nella griglia). */
export type HskChip = 'all' | number | 'band';
/** Stato scelto: tutte, nuove, in apprendimento, consolidate. */
export type StateChip = 'all' | 'new' | 'learning' | 'known';

export interface StudyScope {
  hsk: HskChip;
  state: StateChip;
}

export function parseHskChip(value: string | null): HskChip {
  if (value === 'band') return 'band';
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 9 ? n : 'all';
}

export function parseModeChip(value: string | null): Competency | 'all' {
  return COMPETENCIES.includes(value as Competency) ? (value as Competency) : 'all';
}

export function parseStateChip(value: string | null): StateChip {
  return value === 'new' || value === 'learning' || value === 'known' ? value : 'all';
}

function matchesHsk(lemma: Lemma, hsk: HskChip): boolean {
  if (hsk === 'all') return true;
  if (lemma.hskLevel === null) return false;
  return hsk === 'band' ? lemma.hskLevel >= 7 : lemma.hskLevel === hsk;
}

/** Dati ristretti al filtro: lemmi e stati solo dei lemmi che passano. Le risposte restano intere. */
export function scopeStudyData(data: StudyData, scope: StudyScope): StudyData {
  if (scope.hsk === 'all' && scope.state === 'all') return data;
  const byLemma = groupStates(data.states as SrsState[]);
  const lemmas = data.lemmas.filter((lemma) => {
    if (!matchesHsk(lemma, scope.hsk)) return false;
    if (scope.state === 'all') return true;
    return knowledgeOf(lemma.id, byLemma, CONSOLIDATED_DAYS) === scope.state;
  });
  const ids = new Set(lemmas.map((l) => l.id));
  return { ...data, lemmas, states: data.states.filter((s) => ids.has(s.lemmaId)) };
}
