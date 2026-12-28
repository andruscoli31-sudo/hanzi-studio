// Test delle statistiche: dati inventati, date fisse in ora locale, confini di mezzanotte, buchi nella serie, liste vuote.
import { describe, expect, it } from 'vitest';
import type { Lemma, ReviewRecord, SrsState, StudySession } from './model';
import {
  qualityLast30,
  activeDaysIn,
  activityGrid,
  computeStats,
  dueSummary,
  hskBreakdown,
  lemmaSummary,
  localDayKey,
  recurringErrors,
  reviewCounts,
  studyMinutesLast7,
  studyStreak,
} from './stats';

// Mercoledì 11 marzo 2026, ore 10:00 locali. Tutte le date sono costruite in ora locale: i test valgono in ogni fuso.
const NOW = new Date(2026, 2, 11, 10, 0, 0);
/** ISO di un istante locale: `at(-1, 23, 59)` = ieri alle 23:59. */
const at = (dayOffset: number, h = 12, m = 0, s = 0) =>
  new Date(2026, 2, 11 + dayOffset, h, m, s).toISOString();

function lemma(id: string, over: Partial<Lemma> = {}): Lemma {
  return {
    id,
    simplified: '书',
    pinyin: 'shū',
    pinyinNumeric: 'shu1',
    pinyinPlain: 'shu',
    meaningsIt: ['libro'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: 1,
    notes: '',
    categoryId: null,
    createdAt: at(-40),
    updatedAt: at(-40),
    archived: false,
    ...over,
  };
}

function state(lemmaId: string, over: Partial<SrsState> = {}): SrsState {
  return {
    id: `${lemmaId}:recognition`,
    lemmaId,
    competency: 'recognition',
    due: at(3),
    stability: 5,
    difficulty: 5,
    reps: 2,
    lapses: 0,
    state: 2,
    lastReview: at(-2),
    paramsVersion: 'x',
    learningSteps: 0,
    scheduledDays: 3,
    elapsedDays: 2,
    createdAt: at(-5),
    updatedAt: at(-2),
    ...over,
  };
}

let n = 0;
function review(
  lemmaId: string,
  answeredAt: string,
  rating: 1 | 2 | 3 | 4 = 3,
): ReviewRecord {
  return {
    id: `r${++n}`,
    lemmaId,
    competency: 'recognition',
    rating,
    answeredAt,
    responseMs: 3000,
    sessionId: null,
    previousState: null,
  };
}

function session(startOffset: number, minutes: number | null, h = 9): StudySession {
  const start = new Date(2026, 2, 11 + startOffset, h, 0, 0);
  return {
    id: `s${++n}`,
    startedAt: start.toISOString(),
    endedAt:
      minutes === null
        ? null
        : new Date(start.getTime() + minutes * 60_000).toISOString(),
    plannedCount: 10,
    completedCount: 10,
    mode: 'today',
  };
}

describe('localDayKey', () => {
  it('usa il giorno locale, non UTC', () => {
    expect(localDayKey(new Date(2026, 2, 11, 0, 30))).toBe('2026-03-11');
    expect(localDayKey(new Date(2026, 2, 11, 23, 59, 59))).toBe('2026-03-11');
    expect(localDayKey(new Date(2026, 11, 1))).toBe('2026-12-01');
  });
});

describe('lemmaSummary', () => {
  it('conta totali, attivi e archiviati', () => {
    const s = lemmaSummary([lemma('a'), lemma('b'), lemma('c', { archived: true })]);
    expect(s).toEqual({ total: 3, active: 2, archived: 1 });
  });
  it('archivio vuoto: tutti zero', () => {
    expect(lemmaSummary([])).toEqual({ total: 0, active: 0, archived: 0 });
  });
});

describe('hskBreakdown', () => {
  const lemmas = [
    lemma('a', { hskLevel: 1 }),
    lemma('b', { hskLevel: 1 }),
    lemma('c', { hskLevel: 3 }),
    lemma('d', { hskLevel: 3, archived: true }),
    lemma('e', { hskLevel: null }),
  ];
  it('conta i lemmi attivi per livello e quelli appresi (stato diverso da nuovo)', () => {
    const states = [
      state('a', { state: 2 }),
      state('b', { state: 0 }), // nuova: non conta come appresa
      state('c', { state: 1 }),
      state('d', { state: 2 }), // archiviato: fuori dal conteggio
    ];
    const { levels, noLevel } = hskBreakdown(lemmas, states);
    expect(levels.map((r) => r.total)).toEqual([2, 0, 1, 0, 0, 0, 0, 0, 0]);
    expect(levels.map((r) => r.learned)).toEqual([1, 0, 1, 0, 0, 0, 0, 0, 0]);
    expect(noLevel).toEqual({ level: null, total: 1, learned: 0 });
  });
  it('un lemma con più modalità conta una volta sola', () => {
    const states = [
      state('a', { state: 2 }),
      state('a', { id: 'a:recall', competency: 'recall', state: 3 }),
    ];
    expect(hskBreakdown(lemmas, states).levels[0]).toMatchObject({
      total: 2,
      learned: 1,
    });
  });
});

describe('reviewCounts', () => {
  it('oggi, 7 e 30 giorni di calendario, con il confine di mezzanotte', () => {
    const reviews = [
      review('a', at(0, 0, 0, 0)), // oggi, un istante dopo mezzanotte
      review('a', at(0, 9, 59)),
      review('a', at(-1, 23, 59, 59)), // ieri, un secondo prima di mezzanotte
      review('a', at(-6, 0, 0, 0)), // primo istante della finestra dei 7 giorni
      review('a', at(-7, 23, 59, 59)), // fuori dai 7, dentro i 30
      review('a', at(-29, 0, 0, 0)), // primo istante della finestra dei 30 giorni
      review('a', at(-30, 23, 59, 59)), // fuori
    ];
    expect(reviewCounts(reviews, NOW)).toEqual({ today: 2, last7: 4, last30: 6 });
  });
  it('a mezzanotte e un secondo "oggi" è già il giorno dopo', () => {
    const justAfter = new Date(2026, 2, 12, 0, 0, 1);
    const reviews = [review('a', at(0, 23, 59, 59)), review('a', at(1, 0, 0, 0))];
    expect(reviewCounts(reviews, justAfter).today).toBe(1);
  });
  it('senza risposte: tutti zero', () => {
    expect(reviewCounts([], NOW)).toEqual({ today: 0, last7: 0, last30: 0 });
  });
});

describe('qualityLast30', () => {
  it('conta Bene e Facile come ricordate bene', () => {
    const reviews = [
      ...Array.from({ length: 6 }, () => review('a', at(-1), 3)),
      ...Array.from({ length: 4 }, () => review('a', at(-2), 4)),
      ...Array.from({ length: 5 }, () => review('a', at(-3), 2)), // Difficile non conta nella qualità
      ...Array.from({ length: 5 }, () => review('a', at(-3), 1)),
    ];
    expect(qualityLast30(reviews, NOW)).toEqual({
      trials: 20,
      wellRemembered: 10,
      percent: 50,
    });
  });
  it('sotto la soglia di prove non dà la percentuale', () => {
    const reviews = Array.from({ length: 19 }, () => review('a', at(-1), 3));
    expect(qualityLast30(reviews, NOW)).toEqual({
      trials: 19,
      wellRemembered: 19,
      percent: null,
    });
  });
  it('ignora le risposte oltre i 30 giorni', () => {
    const reviews = [review('a', at(-30, 12), 3), review('a', at(-1), 1)];
    expect(qualityLast30(reviews, NOW, 1)).toEqual({
      trials: 1,
      wellRemembered: 0,
      percent: 0,
    });
  });
  it('nessuna risposta: percentuale assente, niente divisione per zero', () => {
    expect(qualityLast30([], NOW, 0).percent).toBeNull();
  });
});

describe('dueSummary', () => {
  const lemmas = [lemma('a'), lemma('b', { archived: true })];
  it('separa scadute e prossimi 7 giorni, estremo incluso', () => {
    const states = [
      state('a', { id: 's1', due: at(0, 9, 59) }), // scaduta
      state('a', { id: 's2', due: NOW.toISOString() }), // scade adesso: scaduta
      state('a', { id: 's3', due: at(0, 10, 1) }), // tra un minuto
      state('a', { id: 's4', due: at(7, 10, 0) }), // esattamente tra 7 giorni: dentro
      state('a', { id: 's5', due: at(7, 10, 1) }), // un minuto oltre: fuori
      state('b', { id: 's6', due: at(1) }), // lemma archiviato: non conta
      state('zzz', { id: 's7', due: at(1) }), // lemma non più presente: non conta
    ];
    expect(dueSummary(states, lemmas, NOW)).toEqual({ overdue: 2, next7: 2 });
  });
  it('nessuno stato: zero', () => {
    expect(dueSummary([], lemmas, NOW)).toEqual({ overdue: 0, next7: 0 });
  });
});

describe('studyStreak', () => {
  it('conta i giorni consecutivi fino a oggi', () => {
    const ts = [at(0), at(-1), at(-2), at(-3, 23, 30)];
    expect(studyStreak(ts, NOW)).toBe(4);
  });
  it('un buco di un giorno interrompe la serie', () => {
    // oggi, ieri, [buco: -2], -3, -4
    const ts = [at(0), at(-1), at(-3), at(-4)];
    expect(studyStreak(ts, NOW)).toBe(2);
  });
  it('se oggi non si è ancora studiato la serie non si spezza: parte da ieri', () => {
    expect(studyStreak([at(-1), at(-2)], NOW)).toBe(2);
  });
  it('senza studio né oggi né ieri la serie è zero', () => {
    expect(studyStreak([at(-2), at(-3)], NOW)).toBe(0);
  });
  it('più risposte nello stesso giorno contano un giorno', () => {
    expect(studyStreak([at(0, 8), at(0, 9), at(0, 23, 59, 59)], NOW)).toBe(1);
  });
  it('confine di mezzanotte: 23:59:59 e 00:00:00 sono due giorni diversi', () => {
    const justAfter = new Date(2026, 2, 12, 0, 0, 30);
    expect(studyStreak([at(0, 23, 59, 59), at(1, 0, 0, 0)], justAfter)).toBe(2);
    // stesse due risposte ma a cavallo di un buco: 23:59:59 di -2 e 00:00:00 di 0
    expect(studyStreak([at(-2, 23, 59, 59), at(0, 0, 0, 0)], NOW)).toBe(1);
  });
  it('attraversa il cambio dell’ora legale senza perdere giorni', () => {
    // 29 marzo 2026: in Europa si passa all'ora legale (giorno di 23 ore).
    const now = new Date(2026, 2, 30, 10, 0, 0);
    const ts = [
      new Date(2026, 2, 30, 8).toISOString(),
      new Date(2026, 2, 29, 8).toISOString(),
      new Date(2026, 2, 28, 8).toISOString(),
    ];
    expect(studyStreak(ts, now)).toBe(3);
  });
  it('nessuna risposta: zero', () => {
    expect(studyStreak([], NOW)).toBe(0);
  });
});

describe('activityGrid', () => {
  it('ha un elemento per giorno, dal più vecchio a oggi, con i conteggi', () => {
    const grid = activityGrid([at(0), at(0, 15), at(-2), at(-29), at(-30)], NOW);
    expect(grid).toHaveLength(30);
    expect(grid[0]).toEqual({ date: '2026-02-10', count: 1 }); // -29 giorni
    expect(grid[29]).toEqual({ date: '2026-03-11', count: 2 });
    expect(grid[27]).toEqual({ date: '2026-03-09', count: 1 });
    expect(activeDaysIn(grid)).toBe(3); // il giorno -30 è fuori
  });
  it('senza risposte: 30 giorni a zero', () => {
    const grid = activityGrid([], NOW);
    expect(grid).toHaveLength(30);
    expect(activeDaysIn(grid)).toBe(0);
  });
});

describe('studyMinutesLast7', () => {
  it('somma le sessioni concluse degli ultimi 7 giorni e ignora quelle senza fine', () => {
    const sessions = [
      session(0, 12),
      session(-6, 30),
      session(-1, null), // senza fine: non si conta
      session(-7, 45), // fuori dai 7 giorni
    ];
    expect(studyMinutesLast7(sessions, NOW)).toBe(42);
  });
  it('durata negativa (orologio cambiato) vale zero', () => {
    const bad = session(0, -5);
    expect(studyMinutesLast7([bad, session(0, 10)], NOW)).toBe(10);
  });
  it('nessuna sessione: zero', () => {
    expect(studyMinutesLast7([], NOW)).toBe(0);
  });
});

describe('recurringErrors', () => {
  it('lista vuota se non ci sono risposte "Di nuovo"', () => {
    expect(recurringErrors([], NOW)).toEqual([]);
    expect(
      recurringErrors([review('a', at(-1), 3), review('a', at(-1), 2)], NOW),
    ).toEqual([]);
  });
  it('ordina per numero di "Di nuovo" e a parità per errore più recente', () => {
    const reviews = [
      review('a', at(-5), 1),
      review('b', at(-1), 1),
      review('b', at(-2), 1),
      review('c', at(-3), 1),
      review('c', at(-4), 1),
      review('a', at(-6), 1),
      review('a', at(-7), 3), // non è un errore
    ];
    expect(recurringErrors(reviews, NOW)).toEqual([
      { lemmaId: 'b', again: 2 }, // pari con c e a, ma errore più recente
      { lemmaId: 'c', again: 2 },
      { lemmaId: 'a', again: 2 },
    ]);
  });
  it('ignora gli errori oltre i 30 giorni e limita a 10 lemmi', () => {
    const reviews = [
      review('old', at(-30, 12), 1),
      ...Array.from({ length: 12 }, (_, i) => review(`l${i}`, at(-1, 8, i), 1)),
    ];
    const result = recurringErrors(reviews, NOW);
    expect(result).toHaveLength(10);
    expect(result.some((e) => e.lemmaId === 'old')).toBe(false);
  });
});

describe('computeStats', () => {
  it('mette insieme gli indicatori', () => {
    const lemmas = [lemma('a'), lemma('b', { archived: true })];
    const reviews = [review('a', at(0, 8), 1), review('a', at(-1), 3)];
    const stats = computeStats(
      {
        lemmas,
        states: [state('a', { due: at(2) })],
        reviews,
        reviewTimestamps: reviews.map((r) => r.answeredAt),
        sessions: [session(0, 8)],
      },
      NOW,
    );
    expect(stats.lemmas).toEqual({ total: 2, active: 1, archived: 1 });
    expect(stats.counts).toEqual({ today: 1, last7: 2, last30: 2 });
    expect(stats.quality.percent).toBeNull();
    expect(stats.due.next7).toBe(1);
    expect(stats.streak).toBe(2);
    expect(stats.activeDays).toBe(2);
    expect(stats.minutes7).toBe(8);
    expect(stats.errors).toEqual([{ lemmaId: 'a', again: 1 }]);
  });
  it('con dati vuoti non fallisce', () => {
    const stats = computeStats(
      { lemmas: [], states: [], reviews: [], reviewTimestamps: [], sessions: [] },
      NOW,
    );
    expect(stats.streak).toBe(0);
    expect(stats.errors).toEqual([]);
    expect(stats.grid).toHaveLength(30);
  });
});

describe('prestazioni', () => {
  it('calcola tutto su 20.000 risposte e 5.000 lemmi in meno di mezzo secondo', () => {
    const lemmas = Array.from({ length: 5000 }, (_, i) =>
      lemma(`l${i}`, { hskLevel: ((i % 6) + 1) as Lemma['hskLevel'] }),
    );
    const states = lemmas.flatMap((l, i) => [
      state(l.id, { id: `${l.id}:a`, due: at((i % 14) - 3) }),
      state(l.id, { id: `${l.id}:b`, competency: 'recall', state: (i % 3) as 0 | 1 | 2 }),
    ]);
    const reviews = Array.from({ length: 20_000 }, (_, i) =>
      review(
        `l${i % 5000}`,
        at(-(i % 120), 8 + (i % 10), i % 60),
        ((i % 4) + 1) as 1 | 2 | 3 | 4,
      ),
    );
    const t0 = performance.now();
    computeStats(
      {
        lemmas,
        states,
        reviews,
        reviewTimestamps: reviews.map((r) => r.answeredAt),
        sessions: [],
      },
      NOW,
    );
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
