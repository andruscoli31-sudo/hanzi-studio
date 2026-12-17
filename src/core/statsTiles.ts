// Riquadri del riepilogo Statistiche: calcolati da numeri già letti, senza I/O. «–» dove il dato non c'è ancora.
import type { StatsSummary } from './stats';
import { CONSOLIDATED_DAYS, learnedWithin, wordStateCounts } from './statsBoxes';
import { groupStates, knowledgeOf } from './reader';
import type { Lemma, SrsState } from './model';

/** Riquadri del riepilogo (13, nell'ordine della vecchia app). «–» dove il dato non è ancora calcolato. */
export function summaryTiles(
  s: StatsSummary,
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
  now: Date,
): { key: string; value: string }[] {
  const words = wordStateCounts(lemmas, states);
  const lapsed = new Set(states.filter((st) => st.lapses > 0).map((st) => st.lemmaId));
  const prod = s.production;
  const prodTotal = prod.correct + prod.wrong;
  const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : '–');
  return [
    { key: 'total', value: String(s.lemmas.total) },
    { key: 'new', value: String(words.new) },
    { key: 'learning', value: String(words.learning) },
    { key: 'known', value: String(words.known) },
    { key: 'overdue', value: String(s.due.overdue) },
    { key: 'toRecover', value: String(s.toRecoverIds.length) },
    {
      key: 'srsCorrect',
      value: s.accuracy.percent === null ? '–' : `${s.accuracy.percent}%`,
    },
    { key: 'exerciseCorrect', value: pct(prod.correct, prodTotal) },
    { key: 'forgotten', value: String(lapsed.size) },
    { key: 'learned7', value: String(learnedWithin(lemmas, states, now, 7)) },
    { key: 'learned30', value: String(learnedWithin(lemmas, states, now, 30)) },
    { key: 'streak', value: String(s.streak) },
    { key: 'skipped', value: '–' },
  ];
}

/** Chiavi dei riquadri che aprono un elenco di parole (gli altri non hanno un elenco: sono solo numeri). */
export const LISTABLE_TILES = [
  'total',
  'new',
  'learning',
  'known',
  'overdue',
  'toRecover',
  'forgotten',
  'learned7',
  'learned30',
] as const;
export type ListableTile = (typeof LISTABLE_TILES)[number];

export interface TileWordsInput {
  lemmas: readonly Lemma[];
  states: readonly SrsState[];
  toRecoverIds: readonly string[];
  now: Date;
}

/** Le parole dietro un riquadro, nello stesso conteggio mostrato (stesso criterio, senza limiti). */
export function lemmasForTile(key: ListableTile, input: TileWordsInput): Lemma[] {
  const { lemmas, states, toRecoverIds, now } = input;
  const active = lemmas.filter((l) => !l.archived);
  const byLemma = groupStates(states);
  const kind = (l: Lemma) => knowledgeOf(l.id, byLemma, CONSOLIDATED_DAYS);
  const recover = new Set(toRecoverIds);
  const DAY = 24 * 60 * 60 * 1000;
  const firstSeen = (id: string) =>
    Math.min(...(byLemma.get(id) ?? []).map((s) => Date.parse(s.createdAt)));
  switch (key) {
    case 'total':
      return active;
    case 'new':
    case 'learning':
    case 'known':
      return active.filter((l) => kind(l) === key);
    case 'overdue':
      return active.filter((l) =>
        (byLemma.get(l.id) ?? []).some((s) => Date.parse(s.due) < now.getTime()),
      );
    case 'toRecover':
      return active.filter((l) => recover.has(l.id));
    case 'forgotten':
      return active.filter((l) => (byLemma.get(l.id) ?? []).some((s) => s.lapses > 0));
    case 'learned7':
    case 'learned30': {
      const days = key === 'learned7' ? 7 : 30;
      return active.filter((l) => {
        const first = firstSeen(l.id);
        return (
          Number.isFinite(first) &&
          first >= now.getTime() - days * DAY &&
          first <= now.getTime()
        );
      });
    }
  }
}

export function isListable(key: string): key is ListableTile {
  return (LISTABLE_TILES as readonly string[]).includes(key);
}
