// Test della coda di ripasso: ordine lessicografico, limiti, errori recenti, varietà, modalità disponibili e velocità.
import { describe, expect, it } from 'vitest';
import { COMPETENCIES } from './model';
import type { Competency, Lemma, Rating, ReviewRecord, SrsState } from './model';
import {
  buildExtraQueue,
  buildSessionPlan,
  averageResponseMs,
  maxItemsFor,
  LISTENING_INTRO_FOCUSED,
  LISTENING_INTRO_PER_DAY,
} from './studyQueue';
import type { QueueOptions, StudyData } from './studyQueue';

const NOW = new Date('2026-03-10T10:00:00.000Z');
const iso = (offsetMs: number) => new Date(NOW.getTime() + offsetMs).toISOString();
const H = 3_600_000;
const D = 86_400_000;

function lemma(i: number, over: Partial<Lemma> = {}): Lemma {
  return {
    id: `l${i}`,
    simplified: `字${i}`,
    pinyin: 'zì',
    pinyinNumeric: 'zi4',
    pinyinPlain: 'zi',
    meaningsIt: [`significato ${i}`],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: 1,
    notes: '',
    categoryId: null,
    createdAt: iso(-100 * D + i * 1000),
    updatedAt: iso(-100 * D),
    archived: false,
    ...over,
  };
}

function state(
  lemmaId: string,
  competency: Competency,
  over: Partial<SrsState> = {},
): SrsState {
  return {
    id: `${lemmaId}:${competency}`,
    lemmaId,
    competency,
    due: iso(-H),
    stability: 10,
    difficulty: 5,
    reps: 3,
    lapses: 0,
    state: 2,
    lastReview: iso(-5 * D),
    paramsVersion: 'x',
    learningSteps: 0,
    scheduledDays: 5,
    elapsedDays: 5,
    createdAt: iso(-30 * D),
    updatedAt: iso(-5 * D),
    ...over,
  };
}

function review(
  lemmaId: string,
  competency: Competency,
  rating: Rating,
  offsetMs: number,
  responseMs = 8000,
): ReviewRecord {
  return {
    id: `r-${lemmaId}-${competency}-${offsetMs}`,
    lemmaId,
    competency,
    rating,
    answeredAt: iso(offsetMs),
    responseMs,
    sessionId: null,
    previousState: null,
  };
}

const data = (over: Partial<StudyData> = {}): StudyData => ({
  lemmas: [],
  states: [],
  reviews: [],
  clozeLemmaIds: new Set(),
  audioLemmaIds: new Set(),
  ...over,
});

const opts = (over: Partial<QueueOptions> = {}): QueueOptions => ({
  now: NOW,
  newPerDay: 10,
  sessionMinutes: 30,
  enabled: COMPETENCIES,
  ...over,
});

const keys = (items: { lemmaId: string; competency: string }[]) =>
  items.map((i) => `${i.lemmaId}:${i.competency}`);

describe('ordine lessicografico dei gruppi', () => {
  it('scadenze, poi errori, poi debolezze, poi nuovi, qualunque sia l’ordine di arrivo', () => {
    const lemmas = ['a', 'b', 'c', 'd', 'n'].map((id, i) => lemma(i, { id }));
    const states = [
      state('a', 'recognition', { due: iso(-2 * D) }), // scaduto
      state('b', 'recognition', { due: iso(3 * D) }), // errore recente, non scaduto
      state('c', 'recognition', { due: iso(2 * H), stability: 0.5 }), // fragile, scade entro 24 ore
      state('d', 'recognition', { due: iso(20 * D) }), // a posto
    ];
    const reviews = [review('b', 'recognition', 1, -2 * H)];
    const plan = buildSessionPlan(
      data({ lemmas, states, reviews }),
      opts({ enabled: ['recognition'] }),
    );
    expect(keys(plan.items)).toEqual([
      'a:recognition',
      'b:recognition',
      'c:recognition',
      'n:recognition',
    ]);
    expect(plan.items.map((i) => i.bucket)).toEqual(['due', 'error', 'weak', 'new']);
    expect(plan.dueTotal).toBe(1);
  });

  it('i ripassi scaduti sono ordinati per scadenza crescente', () => {
    const lemmas = [0, 1, 2].map((i) => lemma(i));
    const states = [
      state('l0', 'recognition', { due: iso(-1 * H) }),
      state('l1', 'recognition', { due: iso(-5 * D) }),
      state('l2', 'recognition', { due: iso(-2 * D) }),
    ];
    const plan = buildSessionPlan(
      data({ lemmas, states }),
      opts({ enabled: ['recognition'] }),
    );
    expect(keys(plan.items)).toEqual([
      'l1:recognition',
      'l2:recognition',
      'l0:recognition',
    ]);
  });

  it('conta le scadenze per competenza solo per le modalità attive e disponibili', () => {
    const lemmas = [lemma(0)];
    const states = COMPETENCIES.map((c) => state('l0', c));
    const plan = buildSessionPlan(
      data({ lemmas, states }),
      opts({
        enabled: ['recognition', 'recall', 'listening', 'cloze'],
      }),
    );
    // niente ascolto (nessuna voce né audio) e niente lacuna (nessuna frase) né pinyin (disattivato)
    expect(plan.dueByCompetency).toEqual({
      recognition: 1,
      recall: 1,
      listening: 0,
      pinyin: 0,
      cloze: 0,
      writing: 0,
      production: 0,
    });
  });

  it('scrittura: solo per i lemmi fatti tutti di caratteri cinesi', () => {
    const lemmas = [lemma(0, { simplified: '字' }), lemma(1, { simplified: 'T恤' })];
    const states = [state('l0', 'writing'), state('l1', 'writing')];
    const plan = buildSessionPlan(
      data({ lemmas, states }),
      opts({ enabled: ['writing'] }),
    );
    expect(plan.dueByCompetency.writing).toBe(1);
  });
});

describe('errori recenti', () => {
  const lemmas = [lemma(1), lemma(2), lemma(3)];
  const future = (id: string) => state(id, 'recognition', { due: iso(5 * D) });

  it('un errore corretto da una risposta successiva non conta', () => {
    const plan = buildSessionPlan(
      data({
        lemmas,
        states: [future('l1'), future('l2'), future('l3')],
        reviews: [
          review('l1', 'recognition', 1, -3 * H),
          review('l1', 'recognition', 3, -1 * H), // corretto
          review('l2', 'recognition', 1, -2 * H), // ancora da correggere
          review('l3', 'recognition', 1, -30 * H), // più vecchio di 24 ore
        ],
      }),
      opts({ enabled: ['recognition'], includeNew: false }),
    );
    expect(plan.items.filter((i) => i.bucket === 'error').map((i) => i.lemmaId)).toEqual([
      'l2',
    ]);
    expect(plan.errorLemmas).toBe(1);
  });

  it('conta nel riepilogo anche gli errori già scaduti, senza duplicarli', () => {
    const plan = buildSessionPlan(
      data({
        lemmas: [lemma(1)],
        states: [state('l1', 'recognition', { due: iso(-H) })],
        reviews: [review('l1', 'recognition', 1, -3 * H)],
      }),
      opts({ enabled: ['recognition'] }),
    );
    expect(plan.items).toHaveLength(1);
    expect(plan.items[0].bucket).toBe('due');
    expect(plan.errorLemmas).toBe(1);
  });
});

describe('limite dei ripassi al giorno', () => {
  const lemmas = Array.from({ length: 8 }, (_, i) => lemma(i));
  const states = lemmas.slice(0, 6).map((l) => state(l.id, 'recognition'));
  const only = { competencies: ['recognition'] as Competency[] };

  it('senza limite, o con 0, entrano tutti i ripassi scaduti', () => {
    const d = data({ lemmas, states });
    for (const over of [{}, { reviewsPerDay: 0 }]) {
      const p = buildSessionPlan(d, opts({ ...only, ...over }));
      expect(p.plannedByBucket.due).toBe(6);
      expect(p.heldBack).toBe(0);
    }
  });

  it('il limite toglie ripassi, non parole nuove, e dice quanti restano', () => {
    const p = buildSessionPlan(
      data({ lemmas, states }),
      opts({ ...only, reviewsPerDay: 2 }),
    );
    expect(p.plannedByBucket).toMatchObject({ due: 2, new: 2 });
    expect(p.heldBack).toBe(4);
  });

  it('scalano le risposte di oggi su parole già note, non quelle sulle parole nuove di oggi', () => {
    const p = buildSessionPlan(
      data({
        lemmas,
        // l7 è stata introdotta un'ora fa: la sua risposta conta nel limite delle parole nuove.
        states: [
          ...states,
          state('l7', 'recognition', { createdAt: iso(-H), due: iso(D) }),
        ],
        reviews: [
          review('l0', 'recognition', 3, -5 * D),
          review('l0', 'recognition', 3, -H),
          review('l7', 'recognition', 3, -H),
        ],
      }),
      opts({ ...only, reviewsPerDay: 2, includeNew: false }),
    );
    expect(p.plannedByBucket.due).toBe(1);
  });

  it('a limite raggiunto la sessione è vuota ma dice che restano ripassi', () => {
    const p = buildSessionPlan(
      data({
        lemmas,
        states,
        reviews: [review('l0', 'recall', 3, -5 * D), review('l0', 'recall', 3, -H)],
      }),
      opts({ ...only, reviewsPerDay: 1, includeNew: false }),
    );
    expect(p.items).toHaveLength(0);
    expect(p.heldBack).toBe(6);
  });
});

describe('nuovi lemmi', () => {
  const pool = Array.from({ length: 30 }, (_, i) => lemma(i));

  it('rispetta il limite giornaliero', () => {
    const plan = buildSessionPlan(data({ lemmas: pool }), opts({ newPerDay: 7 }));
    expect(plan.items.filter((i) => i.bucket === 'new')).toHaveLength(7);
    expect(plan.newAvailable).toBe(7);
  });

  it('sottrae i lemmi già introdotti oggi, non quelli di ieri', () => {
    const states = [
      state('l0', 'recognition', { createdAt: iso(-2 * H), due: iso(5 * D) }),
      state('l1', 'recognition', { createdAt: iso(-2 * H), due: iso(5 * D) }),
      state('l2', 'recognition', { createdAt: iso(-3 * D), due: iso(5 * D) }),
    ];
    const plan = buildSessionPlan(
      data({ lemmas: pool, states }),
      opts({ newPerDay: 5, enabled: ['recognition'] }),
    );
    expect(plan.introducedToday).toBe(2);
    expect(plan.items.filter((i) => i.bucket === 'new')).toHaveLength(3);
  });

  it('a limite raggiunto non entra nessun nuovo lemma', () => {
    const states = [0, 1, 2].map((i) =>
      state(`l${i}`, 'recognition', { createdAt: iso(-H), due: iso(5 * D) }),
    );
    const plan = buildSessionPlan(
      data({ lemmas: pool, states }),
      opts({ newPerDay: 3, enabled: ['recognition'] }),
    );
    expect(plan.items.some((i) => i.bucket === 'new')).toBe(false);
    expect(plan.newAvailable).toBe(0);
  });

  it('si parte dalla categoria scelta, poi dai livelli HSK più bassi', () => {
    const lemmas = [
      lemma(1, { hskLevel: 3, categoryId: 'cat' }),
      lemma(2, { hskLevel: 1 }),
      lemma(3, { hskLevel: 2 }),
      lemma(4, { hskLevel: null }),
    ];
    const plain = buildSessionPlan(data({ lemmas }), opts({ enabled: ['recognition'] }));
    expect(plain.items.map((i) => i.lemmaId)).toEqual(['l2', 'l3', 'l1', 'l4']);
    const withCat = buildSessionPlan(
      data({ lemmas }),
      opts({ enabled: ['recognition'], categoryId: 'cat' }),
    );
    expect(withCat.items.map((i) => i.lemmaId)).toEqual(['l1', 'l2', 'l3', 'l4']);
  });

  it('un lemma nuovo parte dal riconoscimento; se disattivato dalla prima modalità attiva', () => {
    const lemmas = [lemma(1)];
    expect(buildSessionPlan(data({ lemmas }), opts()).items[0].competency).toBe(
      'recognition',
    );
    expect(
      buildSessionPlan(data({ lemmas }), opts({ enabled: ['pinyin', 'recall'] })).items[0]
        .competency,
    ).toBe('recall');
  });

  it('includeNew=false esclude i nuovi', () => {
    const plan = buildSessionPlan(data({ lemmas: pool }), opts({ includeNew: false }));
    expect(plan.items).toHaveLength(0);
  });
});

describe('modalità poco esercitate e stati fragili', () => {
  it('propone le modalità mai provate di un lemma già introdotto, dopo gli stati fragili', () => {
    const lemmas = [lemma(1), lemma(2)];
    const states = [
      state('l1', 'recognition', { due: iso(10 * D) }),
      state('l2', 'recognition', { due: iso(6 * H), stability: 0.8 }),
    ];
    const plan = buildSessionPlan(
      data({ lemmas, states }),
      opts({ enabled: ['recognition', 'recall'], includeNew: false }),
    );
    expect(keys(plan.items).sort()).toEqual(['l1:recall', 'l2:recall', 'l2:recognition']);
    expect(plan.items.every((i) => i.bucket === 'weak')).toBe(true);
  });

  it('la frase con lacuna richiede una frase che contiene la parola', () => {
    const lemmas = [lemma(1), lemma(2)];
    const states = [
      state('l1', 'recognition', { due: iso(10 * D) }),
      state('l2', 'recognition', { due: iso(10 * D) }),
    ];
    const plan = buildSessionPlan(
      data({ lemmas, states, clozeLemmaIds: new Set(['l2']) }),
      opts({ enabled: ['recognition', 'cloze'], includeNew: false }),
    );
    expect(keys(plan.items)).toEqual(['l2:cloze']);
  });

  describe('ascolto con la voce sintetica', () => {
    const lemmas = Array.from({ length: 60 }, (_, i) => lemma(i));
    const enabled = ['recognition', 'listening'] as Competency[];
    const known = lemmas.map((l) => state(l.id, 'recognition', { due: iso(10 * D) }));
    const listening = (d: StudyData, o: Partial<QueueOptions> = {}) =>
      buildSessionPlan(d, opts({ enabled, includeNew: false, ...o })).items.filter(
        (x) => x.competency === 'listening',
      );
    const base = data({ lemmas, states: known, syntheticVoice: true });

    it('senza voce non si propone; con la voce entrano poche parole al giorno', () => {
      expect(listening({ ...base, syntheticVoice: false })).toHaveLength(0);
      // Con le registrazioni dell'app l'ascolto c'è anche se il telefono è muto, con gli stessi limiti.
      const recorded = {
        ...base,
        syntheticVoice: false,
        recordedLemmaIds: new Set(lemmas.map((l) => l.id)),
      };
      expect(listening(recorded)).toHaveLength(listening(base).length);
      expect(listening(base)).toHaveLength(LISTENING_INTRO_PER_DAY);
    });

    it('conta quelle già cominciate oggi; in una sessione di solo ascolto ne accetta di più', () => {
      const today = [0, 1, 2].map((i) =>
        state(`l${i}`, 'listening', { due: iso(3 * D), createdAt: iso(-60_000) }),
      );
      const d = { ...base, states: [...known, ...today] };
      expect(listening(d)).toHaveLength(LISTENING_INTRO_PER_DAY - 3);
      expect(listening(d, { enabled: ['listening'] })).toHaveLength(
        LISTENING_INTRO_FOCUSED - 3,
      );
    });

    it('non toglie mai il posto a una scaduta', () => {
      const due = lemmas.map((l) => state(l.id, 'recognition'));
      expect(listening({ ...base, states: due }, { sessionMinutes: 5 })).toHaveLength(0);
    });

    it('una parola mai vista non comincia dalla voce sintetica', () => {
      const plan = buildSessionPlan(
        data({ lemmas, syntheticVoice: true }),
        opts({ enabled: ['listening'] }),
      );
      expect(plan.items).toHaveLength(0);
    });
  });

  it('l’ascolto senza voce sintetica richiede un audio importato', () => {
    const lemmas = [lemma(1), lemma(2)];
    const states = lemmas.map((l) => state(l.id, 'recognition', { due: iso(10 * D) }));
    const base = data({ lemmas, states, audioLemmaIds: new Set(['l1']) });
    const common = {
      enabled: ['recognition', 'listening'] as Competency[],
      includeNew: false,
    };
    expect(keys(buildSessionPlan(base, opts(common)).items)).toEqual(['l1:listening']);
  });

  it('ignora gli stati di lemmi non presenti (archiviati o eliminati)', () => {
    const plan = buildSessionPlan(
      data({ lemmas: [], states: [state('fantasma', 'recognition')] }),
      opts(),
    );
    expect(plan.items).toHaveLength(0);
    expect(plan.dueTotal).toBe(0);
  });
});

describe('varietà e durata', () => {
  function bigData(): StudyData {
    const lemmas = Array.from({ length: 40 }, (_, i) => lemma(i));
    const states = lemmas.flatMap((l) =>
      COMPETENCIES.map((c) => state(l.id, c, { due: iso(-H) })),
    );
    return data({
      lemmas,
      states,
      clozeLemmaIds: new Set(lemmas.map((l) => l.id)),
    });
  }

  it('mai lo stesso lemma due volte di seguito e nessuna modalità oltre il 40%', () => {
    const plan = buildSessionPlan(bigData(), opts({ sessionMinutes: 15 }));
    expect(plan.items.length).toBeGreaterThan(20);
    for (let i = 1; i < plan.items.length; i++) {
      expect(plan.items[i].lemmaId).not.toBe(plan.items[i - 1].lemmaId);
    }
    const counts = new Map<string, number>();
    for (const it of plan.items)
      counts.set(it.competency, (counts.get(it.competency) ?? 0) + 1);
    for (const n of counts.values())
      expect(n / plan.items.length).toBeLessThanOrEqual(0.4 + 1e-9);
    expect(plan.appliedShare).toBe(0.4);
  });

  it('con poco tempo entrano prima i ripassi scaduti, poi le debolezze', () => {
    const due = Array.from({ length: 6 }, (_, i) => lemma(i));
    const others = Array.from({ length: 30 }, (_, i) => lemma(100 + i));
    const dueStates = due.flatMap((l) =>
      (['recognition', 'recall', 'pinyin'] as Competency[]).map((c) =>
        state(l.id, c, { due: iso(-H) }),
      ),
    );
    const idle = others.map((l) => state(l.id, 'recognition', { due: iso(30 * D) }));
    const plan = buildSessionPlan(
      data({ lemmas: [...due, ...others], states: [...dueStates, ...idle] }),
      opts({
        sessionMinutes: 5,
        enabled: ['recognition', 'recall', 'pinyin'],
        includeNew: false,
      }),
    );
    expect(plan.items.length).toBe(plan.maxItems);
    expect(plan.items.every((i) => i.bucket === 'due')).toBe(true);
  });

  it('le modalità extra di un lemma introdotto oggi si propongono dal giorno dopo', () => {
    const l = lemma(1);
    const today = state('l1', 'recognition', { createdAt: iso(-H), due: iso(10 * D) });
    const yesterday = state('l1', 'recognition', {
      createdAt: iso(-2 * D),
      due: iso(10 * D),
    });
    const o = opts({ enabled: ['recognition', 'recall'], includeNew: false });
    expect(
      buildSessionPlan(data({ lemmas: [l], states: [today] }), o).items,
    ).toHaveLength(0);
    expect(
      keys(buildSessionPlan(data({ lemmas: [l], states: [yesterday] }), o).items),
    ).toEqual(['l1:recall']);
  });

  it('le modalità si alternano: due consecutive uguali solo se non c’è altra scelta', () => {
    const plan = buildSessionPlan(bigData(), opts({ sessionMinutes: 15 }));
    let repeats = 0;
    for (let i = 1; i < plan.items.length; i++) {
      if (plan.items[i].competency === plan.items[i - 1].competency) repeats++;
    }
    expect(repeats).toBe(0);
  });

  it('con poche modalità disponibili la quota sale invece di svuotare la sessione', () => {
    const lemmas = Array.from({ length: 30 }, (_, i) => lemma(i));
    const later = (c: Competency) =>
      lemmas.map((l) => state(l.id, c, { due: iso(9 * D) }));
    const states = [
      ...lemmas.map((l) => state(l.id, 'recognition', { due: iso(-H) })),
      ...later('recall').filter((s) => s.lemmaId !== 'l0'),
      state('l0', 'recall', { due: iso(-H) }),
      ...later('pinyin').filter((s) => s.lemmaId !== 'l1'),
      state('l1', 'pinyin', { due: iso(-H) }),
    ];
    const plan = buildSessionPlan(
      data({ lemmas, states }),
      opts({ enabled: ['recognition', 'recall', 'pinyin'], includeNew: false }),
    );
    // Quasi tutto è riconoscimento: con il 40% la sessione sarebbe di 3 elementi, quindi la quota sale.
    expect(plan.items.length).toBeGreaterThanOrEqual(18);
    expect(plan.appliedShare).toBeGreaterThan(0.4);
  });

  it('con una sola modalità la regola del 40% non si applica', () => {
    const lemmas = Array.from({ length: 12 }, (_, i) => lemma(i));
    const states = lemmas.map((l) => state(l.id, 'recognition', { due: iso(-H) }));
    const plan = buildSessionPlan(
      data({ lemmas, states }),
      opts({ enabled: ['recognition'] }),
    );
    expect(plan.items).toHaveLength(12);
    expect(plan.appliedShare).toBe(1);
  });

  it('un solo lemma: le modalità vengono proposte comunque, anche di seguito', () => {
    const states = COMPETENCIES.map((c) => state('l0', c, { due: iso(-H) }));
    const plan = buildSessionPlan(
      data({
        lemmas: [lemma(0)],
        states,
        clozeLemmaIds: new Set(['l0']),
        audioLemmaIds: new Set(['l0']),
      }),
      opts(),
    );
    expect(plan.items).toHaveLength(5);
  });

  it('la durata limita la coda e un tempo di risposta alto la accorcia', () => {
    const d = bigData();
    const fast = buildSessionPlan(d, opts({ sessionMinutes: 10 }));
    const slowReviews = Array.from({ length: 20 }, (_, i) =>
      review('l0', 'recognition', 3, -i * 1000, 40_000),
    );
    const slow = buildSessionPlan(
      { ...d, reviews: slowReviews },
      opts({ sessionMinutes: 10 }),
    );
    expect(fast.items.length).toBe(fast.maxItems);
    expect(slow.items.length).toBeLessThan(fast.items.length);
    expect(slow.avgResponseMs).toBe(40_000);
    expect(fast.estimatedMinutes).toBeLessThanOrEqual(10);
  });

  it('maxItemsFor e averageResponseMs: valori di riferimento', () => {
    expect(averageResponseMs([])).toBe(15_000);
    expect(maxItemsFor(15, 15_000)).toBe(47);
    expect(maxItemsFor(1, 100_000)).toBe(1);
  });

  it('è deterministica: stessi dati, stessa coda', () => {
    const d = bigData();
    expect(buildSessionPlan(d, opts()).items).toEqual(buildSessionPlan(d, opts()).items);
  });
});

describe('prestazioni', () => {
  it('5.000 lemmi e 15.000 stati: coda costruita in meno di 100 ms', () => {
    const lemmas = Array.from({ length: 5000 }, (_, i) =>
      lemma(i, { hskLevel: ((i % 6) + 1) as 1 }),
    );
    const states: SrsState[] = [];
    lemmas.forEach((l, i) => {
      for (const c of ['recognition', 'recall', 'pinyin'] as Competency[]) {
        states.push(state(l.id, c, { due: iso(((i % 11) - 5) * D) }));
      }
    });
    const d = data({
      lemmas,
      states,
      reviews: Array.from({ length: 200 }, (_, i) =>
        review(`l${i}`, 'recognition', 3, -i * 1000),
      ),
      clozeLemmaIds: new Set(lemmas.slice(0, 2000).map((l) => l.id)),
    });
    const times: number[] = [];
    for (let i = 0; i < 7; i++) {
      const t0 = performance.now();
      const plan = buildSessionPlan(d, opts());
      times.push(performance.now() - t0);
      expect(plan.items.length).toBeGreaterThan(10);
    }
    times.sort((a, b) => a - b);
    const median = times[3];
    console.info(`coda su 5000 lemmi / 15000 stati: mediana ${median.toFixed(1)} ms`);
    expect(median).toBeLessThan(100);
  });
});

describe('coda del ripasso infinito (fase 6)', () => {
  const xopts = {
    now: NOW,
    sessionMinutes: 30,
    enabled: COMPETENCIES,
  };

  it('solo carte già studiate e non scadute: errori recenti, poi fragili, poi le più vicine', () => {
    const lemmas = ['a', 'b', 'c', 'd', 'e', 'n'].map((id, i) => lemma(i, { id }));
    const states = [
      state('a', 'recognition', { due: iso(-D) }), // scaduta: resta al ripasso regolare
      state('b', 'recognition', { due: iso(9 * D) }),
      state('c', 'recognition', { due: iso(3 * D) }),
      state('d', 'recognition', { due: iso(5 * D), stability: 1 }),
      state('e', 'recognition', { due: iso(10 * D) }),
    ];
    const reviews = [review('e', 'recognition', 1, -2 * H)];
    const plan = buildExtraQueue(data({ lemmas, states, reviews }), xopts, 50);
    expect(keys(plan.items)).toEqual([
      'e:recognition',
      'd:recognition',
      'c:recognition',
      'b:recognition',
    ]);
    expect(plan.available).toBe(4);
  });

  it('rispetta il limite giornaliero rimasto', () => {
    const lemmas = ['a', 'b', 'c'].map((id, i) => lemma(i, { id }));
    const states = lemmas.map((l) => state(l.id, 'recognition', { due: iso(4 * D) }));
    expect(buildExtraQueue(data({ lemmas, states }), xopts, 2).items).toHaveLength(2);
    expect(buildExtraQueue(data({ lemmas, states }), xopts, 0).items).toHaveLength(0);
  });

  it('non cambia gli stati in ingresso', () => {
    const lemmas = [lemma(1, { id: 'a' })];
    const states = [state('a', 'recognition', { due: iso(4 * D) })];
    const copy = structuredClone(states);
    buildExtraQueue(data({ lemmas, states }), xopts, 10);
    expect(states).toEqual(copy);
  });
});

describe('esercizi a risposta scritta: solo per le modalità attivate (R1)', () => {
  const WRITTEN: Competency[] = ['writing', 'production', 'listening'];
  const all = () => {
    const lemmas = ['书', '水', '山'].map((c, i) => lemma(i + 1, { simplified: c }));
    const states = lemmas.flatMap((l) =>
      COMPETENCIES.map((c) => state(l.id, c, { due: iso(-H) })),
    );
    return data({
      lemmas,
      states,
      clozeLemmaIds: new Set(lemmas.map((l) => l.id)),
      audioLemmaIds: new Set(lemmas.map((l) => l.id)),
    });
  };

  it('con solo il riconoscimento attivo non entrano scrittura, produzione né ascolto/dettato', () => {
    const plan = buildSessionPlan(all(), opts({ enabled: ['recognition'] }));
    expect(plan.items.length).toBeGreaterThan(0);
    for (const item of plan.items) expect(WRITTEN).not.toContain(item.competency);
  });

  it('se la scrittura è attiva compare, se è spenta no', () => {
    const on = buildSessionPlan(all(), opts({ enabled: ['recognition', 'writing'] }));
    expect(on.items.some((i) => i.competency === 'writing')).toBe(true);
    const off = buildSessionPlan(all(), opts({ enabled: ['recognition', 'recall'] }));
    expect(off.items.some((i) => i.competency === 'writing')).toBe(false);
  });

  it('vale anche per il ripasso infinito', () => {
    const d = all();
    const future = d.states.map((s) => ({ ...s, due: iso(3 * D) }));
    const plan = buildExtraQueue(
      { ...d, states: future },
      { now: NOW, sessionMinutes: 30, enabled: ['recall', 'pinyin'] },
      50,
    );
    expect(plan.items.length).toBeGreaterThan(0);
    for (const item of plan.items) expect(WRITTEN).not.toContain(item.competency);
  });
});
