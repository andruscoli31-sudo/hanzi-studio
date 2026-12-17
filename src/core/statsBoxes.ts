// Riquadri della pagina Statistiche: parole per stato, consolidate per settimana di primo incontro, elenchi filtrabili per livello HSK.
import type { Lemma, SrsState } from './model';
import { groupStates, knowledgeOf } from './reader';
import type { Knowledge } from './reader';

/** Soglia «consolidata» per le statistiche: stabilità media di almeno una settimana (come la soglia predefinita del lettore). */
export const CONSOLIDATED_DAYS = 7;

export interface WordStateCounts {
  new: number;
  learning: number;
  known: number;
}

/** Quante parole attive sono da iniziare, in apprendimento o consolidate. */
export function wordStateCounts(
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
): WordStateCounts {
  const byLemma = groupStates(states);
  const counts: WordStateCounts = { new: 0, learning: 0, known: 0 };
  for (const lemma of lemmas) {
    if (lemma.archived) continue;
    const k = knowledgeOf(lemma.id, byLemma, CONSOLIDATED_DAYS);
    if (k === 'new') counts.new += 1;
    else if (k === 'learning') counts.learning += 1;
    else if (k === 'known') counts.known += 1;
  }
  return counts;
}

/** Parole consolidate ordinate per settimana del primo incontro (la più vecchia per prima; ultima = questa settimana). */
export function consolidatedByWeek(
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
  now: Date,
  weeks = 4,
): number[] {
  const byLemma = groupStates(states);
  const counts = new Array<number>(weeks).fill(0);
  const DAY = 24 * 60 * 60 * 1000;
  for (const lemma of lemmas) {
    if (lemma.archived) continue;
    if (knowledgeOf(lemma.id, byLemma, CONSOLIDATED_DAYS) !== 'known') continue;
    const first = Math.min(
      ...(byLemma.get(lemma.id) ?? []).map((s) => Date.parse(s.createdAt)),
    );
    if (!Number.isFinite(first)) continue;
    const weeksAgo = Math.floor((now.getTime() - first) / (7 * DAY));
    if (weeksAgo >= 0 && weeksAgo < weeks) counts[weeks - 1 - weeksAgo] += 1;
  }
  return counts;
}

/** Parole di un livello HSK (o senza livello) con il loro stato, filtrabili per testo. */
export interface HskWordRow {
  lemma: Lemma;
  knowledge: Knowledge;
}

export function hskWordRows(
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
  level: number | null,
  filter = '',
): HskWordRow[] {
  const byLemma = groupStates(states);
  const q = filter.trim().toLowerCase();
  return lemmas
    .filter(
      (l) => !l.archived && (level === null ? l.hskLevel === null : l.hskLevel === level),
    )
    .filter(
      (l) =>
        !q ||
        l.simplified.includes(q) ||
        l.pinyinPlain.includes(q.replace(/\s+/g, '')) ||
        l.meaningsIt.some((m) => m.toLowerCase().includes(q)),
    )
    .map((lemma) => ({
      lemma,
      knowledge: knowledgeOf(lemma.id, byLemma, CONSOLIDATED_DAYS),
    }))
    .sort((a, b) => a.lemma.simplified.localeCompare(b.lemma.simplified, 'zh-Hans-CN'));
}

/** Parole attive la cui prima competenza è nata negli ultimi `days` giorni («apprese» in 7 o 30 giorni). */
export function learnedWithin(
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
  now: Date,
  days: number,
): number {
  const byLemma = groupStates(states);
  const since = now.getTime() - days * 24 * 60 * 60 * 1000;
  let count = 0;
  for (const lemma of lemmas) {
    if (lemma.archived) continue;
    const created = (byLemma.get(lemma.id) ?? []).map((s) => Date.parse(s.createdAt));
    const first = Math.min(...created);
    if (Number.isFinite(first) && first >= since && first <= now.getTime()) count += 1;
  }
  return count;
}
