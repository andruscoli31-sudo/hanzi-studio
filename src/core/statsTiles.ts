// Riquadri del riepilogo Statistiche: calcolati da numeri già letti, senza I/O. «–» dove il dato non c'è ancora.
import type { Lemma, SrsState } from './model';
import type { StatsSummary } from './stats';
import { learnedWithin, wordStateCounts } from './statsBoxes';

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
    { key: 'toRecover', value: String(s.errors.length) },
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
