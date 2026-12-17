// Test dei riquadri di Statistiche: conteggi per stato, settimane di primo incontro ed elenchi HSK filtrabili.
import { describe, expect, it } from 'vitest';
import type { Lemma, SrsState } from './model';
import {
  consolidatedByWeek,
  hskWordRows,
  learnedWithin,
  wordStateCounts,
} from './statsBoxes';

const NOW = new Date('2026-06-15T12:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86400000).toISOString();

function lemma(
  id: string,
  simplified: string,
  hskLevel: number | null,
  over: Partial<Lemma> = {},
): Lemma {
  return {
    id,
    simplified,
    pinyin: 'pinyin',
    pinyinNumeric: 'pinyin1',
    pinyinPlain: 'pinyin',
    meaningsIt: ['significato di ' + simplified],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: hskLevel as Lemma['hskLevel'],
    notes: '',
    categoryId: null,
    createdAt: daysAgo(100),
    updatedAt: daysAgo(1),
    archived: false,
    ...over,
  } as Lemma;
}

function state(
  lemmaId: string,
  stability: number,
  createdDaysAgo: number,
  competency = 'recognition',
): SrsState {
  return {
    id: `${lemmaId}-${competency}`,
    lemmaId,
    competency,
    due: daysAgo(-1),
    stability,
    difficulty: 5,
    reps: 1,
    lapses: 0,
    state: 2,
    lastReview: daysAgo(1),
    paramsVersion: 'test',
    learningSteps: 0,
    scheduledDays: 1,
    elapsedDays: 1,
    createdAt: daysAgo(createdDaysAgo),
    updatedAt: daysAgo(1),
  } as unknown as SrsState;
}

const lemmas = [
  lemma('a', '好', 1),
  lemma('b', '大', 1),
  lemma('c', '小', 2),
  lemma('d', '旧', null, { archived: true }),
];
const states = [
  state('a', 30, 20), // consolidata, primo incontro 20 giorni fa (settimana 2 fa)
  state('b', 2, 3), // in apprendimento
];

describe('wordStateCounts', () => {
  it('conta da iniziare, in apprendimento e consolidate, senza le archiviate', () => {
    expect(wordStateCounts(lemmas, states)).toEqual({ new: 1, learning: 1, known: 1 });
  });
});

describe('consolidatedByWeek', () => {
  it('mette la parola consolidata nella settimana del primo incontro (ultima colonna = questa settimana)', () => {
    expect(consolidatedByWeek(lemmas, states, NOW)).toEqual([0, 1, 0, 0]);
  });
});

describe('hskWordRows', () => {
  it('elenca le parole di un livello con il loro stato e filtra per testo', () => {
    const rows = hskWordRows(lemmas, states, 1);
    expect(rows.map((r) => [r.lemma.simplified, r.knowledge])).toEqual([
      ['大', 'learning'],
      ['好', 'known'],
    ]);
    expect(hskWordRows(lemmas, states, 1, '大').map((r) => r.lemma.simplified)).toEqual([
      '大',
    ]);
    expect(
      hskWordRows(lemmas, states, 1, 'significato di 好').map((r) => r.lemma.simplified),
    ).toEqual(['好']);
  });

  it('il livello null elenca le parole senza livello', () => {
    expect(hskWordRows(lemmas, states, null)).toEqual([]);
  });
});

describe('learnedWithin', () => {
  it('conta le parole attive la cui prima competenza è nata nella finestra, senza le archiviate', () => {
    // a: primo stato 5 giorni fa (dentro 7); b: 20 giorni fa (fuori 7, dentro 30); d archiviata.
    const s = [state('a', 3, 5), state('b', 3, 20), state('d', 3, 1)];
    expect(learnedWithin(lemmas, s, NOW, 7)).toBe(1);
    expect(learnedWithin(lemmas, s, NOW, 30)).toBe(2);
  });
});
