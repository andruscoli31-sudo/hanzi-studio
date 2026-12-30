// Filtri della sessione (HSK, stato, modalità): ciascuna sezione accetta più valori; lista vuota = tutti. Funzioni pure.
import { COMPETENCIES } from './model';
import type { Competency, Lemma, SrsState } from './model';
import type { StudyData } from './studyQueue';
import { groupStates, knowledgeOf } from './reader';
import { CONSOLIDATED_DAYS } from './statsBoxes';

/** Un livello 1–9, o la fascia 7–9 (come nella griglia). */
export type HskChip = number | 'band';
/** Stato: nuove, in apprendimento, consolidate. */
export type StateChip = 'new' | 'learning' | 'known';

/** Liste scelte: vuota = nessun filtro su quella sezione. */
export type HskSel = HskChip[];
export type StateSel = StateChip[];
export type ModeSel = Competency[];

export interface StudyScope {
  hsk: HskSel;
  state: StateSel;
}

const STATES: StateChip[] = ['new', 'learning', 'known'];

/** Lettura di una lista dall'URL («1,2,band»): valori sconosciuti scartati, doppioni tolti. */
function list<T>(value: string | null, accept: (v: string) => T | null): T[] {
  if (!value) return [];
  const out: T[] = [];
  for (const raw of value.split(',')) {
    const v = accept(raw.trim());
    if (v !== null && !out.includes(v)) out.push(v);
  }
  return out;
}

export function parseHskList(value: string | null): HskSel {
  return list<HskChip>(value, (v) => {
    if (v === 'band') return 'band';
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 9 ? n : null;
  });
}

export function parseStateList(value: string | null): StateSel {
  return list<StateChip>(value, (v) =>
    STATES.includes(v as StateChip) ? (v as StateChip) : null,
  );
}

export function parseModeList(value: string | null): ModeSel {
  return list<Competency>(value, (v) =>
    COMPETENCIES.includes(v as Competency) ? (v as Competency) : null,
  );
}

/** Valore dell'URL per una lista: assente se vuota. */
export function listParam<T extends string | number>(
  values: readonly T[],
): string | null {
  return values.length ? values.join(',') : null;
}

/** Aggiunge o toglie un valore dalla lista. */
export function toggleValue<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}

function matchesHsk(lemma: Lemma, hsk: HskChip): boolean {
  if (lemma.hskLevel === null) return false;
  return hsk === 'band' ? lemma.hskLevel >= 7 : lemma.hskLevel === hsk;
}

/** Dati ristretti ai filtri: una parola passa se corrisponde a un livello scelto E a uno stato scelto. */
export function scopeStudyData(data: StudyData, scope: StudyScope): StudyData {
  if (!scope.hsk.length && !scope.state.length) return data;
  const byLemma = groupStates(data.states as SrsState[]);
  const lemmas = data.lemmas.filter((lemma) => {
    if (scope.hsk.length && !scope.hsk.some((h) => matchesHsk(lemma, h))) return false;
    if (!scope.state.length) return true;
    const k = knowledgeOf(lemma.id, byLemma, CONSOLIDATED_DAYS);
    return scope.state.includes(k as StateChip);
  });
  const ids = new Set(lemmas.map((l) => l.id));
  return {
    ...data,
    lemmas,
    states: data.states.filter((s) => ids.has(s.lemmaId)),
    allStates: data.allStates ?? data.states,
  };
}
