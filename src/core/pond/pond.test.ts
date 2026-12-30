// Regole di obiettivi, mascotte, monete e negozio: soglie, doppioni, massimi che non scendono, fusione di due dispositivi.
import { describe, expect, it } from 'vitest';
import { buildHskIndex } from '../hskList';
import type { HskEntry } from '../hskList';
import type { HskLevel } from '../model';
import { COINS, balanceOf, dueCredits, earned } from './coins';
import type { CoinMove } from './coins';
import { chooseGoals, goalStatus, mergePlans, EMPTY_TALLY } from './goals';
import type { DailyPlan, Goal, GoalInput } from './goals';
import {
  advance,
  canHatch,
  canRetarget,
  cleanName,
  currentForm,
  defaultLevel,
  hatchOptions,
  levelOptions,
  mergeGenerations,
  newGeneration,
  progressOf,
  retarget,
} from './mascot';
import type { MascotGeneration } from './mascot';
import {
  EMPTY_LOOK,
  ITEMS,
  ITEM_IDS,
  itemById,
  ownedItems,
  purchaseProblem,
  readLook,
  toggleItem,
} from './shop';

const T0 = '2026-12-30T08:00:00.000Z';
const T1 = '2026-12-31T08:00:00.000Z';

/** Lista di prova: 100 parole per livello, chiamate «livello-numero». */
const entries: HskEntry[] = ([1, 2, 3, 4, 5, 6, 7] as HskLevel[]).flatMap((level) =>
  Array.from({ length: 100 }, (_, i) => ({
    level,
    zh: `${level}-${i}`,
    py: '',
    en: '',
    order: level * 100 + i,
  })),
);
const index = buildHskIndex(entries);
const words = (level: number, n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => `${level}-${from + i}`);
const born = (over: Partial<Parameters<typeof newGeneration>[0]> = {}) =>
  newGeneration({
    generation: 1,
    name: 'Xiǎolǐ',
    level: 1,
    consolidated: new Set<string>(),
    at: T0,
    ...over,
  });
const grow = (g: MascotGeneration, known: string[], at = T1) =>
  advance(g, index, new Set(known), at);

describe('forme e traguardo', () => {
  it('le soglie sono 25, 60 e 90%', () => {
    const g = born();
    const at = (n: number) => currentForm(grow(g, words(1, n)));
    expect([24, 25, 59, 60, 89, 90].map(at)).toEqual([
      'fry',
      'carp',
      'carp',
      'whiskered',
      'whiskered',
      'dragon',
    ]);
  });

  it('contano solo le parole consolidate dopo la nascita, dentro il traguardo', () => {
    const g = born({ consolidated: new Set(words(1, 20)) });
    expect(progressOf(g, index)).toMatchObject({ size: 80, best: 0, form: 'fry' });
    const later = grow(g, [...words(1, 30), ...words(2, 40)]);
    expect(progressOf(later, index)).toMatchObject({ best: 10, missing: 10 });
    expect(later.words).toBe(50);
  });

  it('non regredisce mai: il massimo e le forme restano', () => {
    const big = grow(born(), words(1, 60));
    const after = grow(big, []);
    expect(after).toBe(big);
    expect(currentForm(after)).toBe('whiskered');
  });

  it('una perla ogni 5%, e crescita fino al 12% dentro la forma', () => {
    const at = (n: number) => progressOf(grow(born(), words(1, n)), index);
    expect([0, 4, 5, 24, 25, 100].map((n) => at(n).pearls)).toEqual([0, 0, 1, 4, 5, 20]);
    expect(at(0).scale).toBe(1);
    expect(at(24).scale).toBeCloseTo(1.096);
    expect(at(25).scale).toBe(1);
    expect(at(100).scale).toBeCloseTo(1.12);
  });

  it('livelli con almeno 50 parole; chi sa quasi tutto può scegliere l’ultimo', () => {
    const some = levelOptions(index, new Set(words(1, 51)));
    expect(some[0]).toEqual({ level: 1, words: 49, allowed: false });
    expect(some[1]).toEqual({ level: 2, words: 149, allowed: true });
    expect(defaultLevel(some)).toBe(2);
    const all = levelOptions(index, new Set(entries.map((e) => e.zh)));
    expect(all.filter((o) => o.allowed).map((o) => o.level)).toEqual([7]);
  });

  it('il traguardo si alza sempre, si abbassa solo da avannotto; la forma resta', () => {
    const fry = born({ level: 3 });
    expect(canRetarget(fry, 1)).toBe(true);
    const lowered = retarget(fry, 1, index, new Set(words(1, 30)), T1);
    expect(currentForm(lowered)).toBe('carp');
    expect(canRetarget(lowered, 3)).toBe(true);
    const raised = retarget(lowered, 3, index, new Set(words(1, 30)), T1);
    expect(currentForm(raised)).toBe('carp');
    expect(progressOf(raised, index)).toMatchObject({ size: 300, best: 30 });
    expect(canRetarget(raised, 2)).toBe(false);
    expect(() => retarget(raised, 2, index, new Set(), T1)).toThrow();
  });

  it('un avannotto nasce solo da un drago, verso una porta più alta', () => {
    const dragon = grow(born(), words(1, 90));
    expect(canHatch(grow(born(), words(1, 60)), 2)).toBe(false);
    expect(canHatch(dragon, 1)).toBe(false);
    expect(
      hatchOptions(dragon, levelOptions(index, new Set(words(1, 90)))).map(
        (o) => o.level,
      ),
    ).toEqual([2, 3, 4, 5, 6, 7]);
    expect(progressOf(dragon, index)).toMatchObject({ form: 'dragon', next: null });
  });

  it('drago d’oro: traguardo 7–9 e il 90% di tutte le parole HSK', () => {
    const all = entries.map((e) => e.zh);
    const before = new Set(all.slice(0, 200));
    const top = born({ level: 7, consolidated: before });
    expect(currentForm(grow(top, all.slice(0, 629)))).toBe('whiskered');
    // 450 su 500 dal suo inizio: drago; ma nel frattempo 40 delle vecchie si sono indebolite.
    expect(currentForm(grow(top, all.slice(40, 650)))).toBe('dragon');
    expect(currentForm(grow(top, all.slice(0, 650)))).toBe('gold');
    expect(currentForm(grow(born({ level: 6 }), all))).toBe('dragon');
  });

  it('il nome ha da 1 a 12 caratteri', () => {
    expect(cleanName('  小鲤 ')).toBe('小鲤');
    expect(cleanName('')).toBeNull();
    expect(cleanName('a'.repeat(13))).toBeNull();
    expect(cleanName('🐟'.repeat(12))).toBe('🐟'.repeat(12));
  });
});

describe('la stessa carpa su due dispositivi', () => {
  const same = (a: MascotGeneration, b: MascotGeneration) => {
    const ab = mergeGenerations(a, b);
    expect(mergeGenerations(b, a)).toEqual(ab);
    expect(mergeGenerations(ab, a)).toEqual(ab);
    expect(mergeGenerations(ab, b)).toEqual(ab);
    return ab;
  };

  it('vince la nascita più vecchia, elenco compreso; le forme si sommano', () => {
    const old = born({ consolidated: new Set(['1-0']), name: 'Prima' });
    const young = grow(born({ at: T1, level: 2, name: 'Seconda' }), words(1, 60), T1);
    const m = same(old, young);
    expect(m).toMatchObject({ activatedAt: T0, baseline: ['1-0'], level: 1, best: 0 });
    expect(m.name).toBe('Prima');
    expect(currentForm(m)).toBe('carp');
  });

  it('nome e traguardo scelti dopo valgono, e i massimi si sommano', () => {
    const start = born();
    const a = { ...grow(start, words(1, 10)), name: 'Nuovo', nameAt: T1 };
    const b = retarget(grow(start, words(1, 15)), 2, index, new Set(words(1, 15)), T1);
    expect(same(a, b)).toMatchObject({ name: 'Nuovo', level: 2, best: 15 });
  });
});

const GOAL_INPUT: GoalInput = {
  day: '2026-12-30',
  due: 23,
  reviewed: 0,
  reviewLimit: 100,
  newWaiting: 30,
  introduced: 0,
  newLimit: 10,
  metWords: 50,
  matching: true,
  competencies: [
    'recognition',
    'recall',
    'listening',
    'pinyin',
    'cloze',
    'writing',
    'production',
  ],
  available: { listening: 20, recall: 20, pinyin: 20, writing: 20, cloze: 20 },
  quality: {
    listening: { answers: 20, good: 12 },
    recall: { answers: 20, good: 18 },
    pinyin: { answers: 9, good: 0 },
    writing: { answers: 0, good: 0 },
    cloze: { answers: 0, good: 0 },
  },
  previous: [[], []],
  grammarReady: true,
  readingReady: true,
};
const choose = (over: Partial<GoalInput> = {}) => chooseGoals({ ...GOAL_INPUT, ...over });

describe('obiettivi del giorno', () => {
  it('ripasso: le scadute, al massimo 40 e mai oltre il limite', () => {
    const target = (over: Partial<GoalInput>) => choose(over)[0];
    expect(target({})).toEqual({ kind: 'review', target: 23 });
    expect(target({ due: 90 })).toEqual({ kind: 'review', target: 40 });
    expect(target({ due: 90, reviewLimit: 30 })).toEqual({ kind: 'review', target: 30 });
    expect(target({ due: 90, reviewLimit: 0 })).toEqual({ kind: 'review', target: 40 });
    // Aggiornata a metà giornata: ciò che si è già fatto conta.
    expect(target({ due: 3, reviewed: 12 })).toEqual({ kind: 'review', target: 15 });
  });

  it('con meno di 5 scadute: parole nuove se il limite lo consente, poi accoppiamento', () => {
    const target = (over: Partial<GoalInput>) => choose({ due: 4, ...over })[0];
    expect(target({})).toEqual({ kind: 'newWords', target: 5 });
    expect(target({ newLimit: 3 })).toEqual({ kind: 'newWords', target: 3 });
    expect(target({ newWaiting: 2 })).toEqual({ kind: 'newWords', target: 2 });
    expect(target({ newLimit: 0 })).toEqual({ kind: 'matching', target: 2 });
    expect(target({ newLimit: 0, matching: false })).toEqual({
      kind: 'review',
      target: 4,
    });
  });

  it('limite già raggiunto: niente ripassi impossibili', () => {
    expect(choose({ due: 50, reviewed: 100 })[0].kind).toBe('newWords');
  });

  it('punto debole: la quota più bassa con almeno 10 risposte', () => {
    expect(choose()[1]).toEqual({
      kind: 'competency',
      competency: 'listening',
      target: 10,
    });
  });

  it('non la stessa competenza per tre giorni di fila', () => {
    const listening: Goal[] = [
      { kind: 'competency', competency: 'listening', target: 10 },
    ];
    expect(choose({ previous: [listening, listening] })[1]).toMatchObject({
      competency: 'recall',
    });
    expect(choose({ previous: [listening, []] })[1]).toMatchObject({
      competency: 'listening',
    });
  });

  it('senza dati a rotazione, solo tra competenze attive e fattibili', () => {
    const none = { answers: 0, good: 0 };
    const quality = {
      listening: none,
      recall: none,
      pinyin: none,
      writing: none,
      cloze: none,
    };
    const picked = Array.from({ length: 8 }, (_, i) =>
      choose({
        quality,
        day: `2026-12-1${i}`,
        competencies: ['recall', 'pinyin', 'cloze'],
        available: { ...GOAL_INPUT.available, cloze: 9 },
      }),
    ).map((g) => g[1].kind === 'competency' && g[1].competency);
    expect(new Set(picked)).toEqual(new Set(['recall', 'pinyin']));
  });

  it('il terzo ruota e non ripete gli altri due', () => {
    const kinds = Array.from(
      { length: 4 },
      (_, i) => choose({ day: `2026-12-1${i}` })[2],
    );
    expect(new Set(kinds.map((g) => g.kind)).size).toBe(4);
    for (let i = 10; i < 30; i++) {
      const goals = choose({ day: `2026-12-${i}`, due: 0, newLimit: 0 });
      expect(goals).toHaveLength(3);
      expect(new Set(goals.map((g) => JSON.stringify(g))).size).toBe(3);
    }
  });

  it('propone solo ciò che si può fare; con un archivio appena nato restano obiettivi fattibili', () => {
    const goals = choose({
      due: 0,
      metWords: 0,
      available: { listening: 0, recall: 0, pinyin: 0, writing: 0, cloze: 0 },
    });
    expect(goals.map((g) => g.kind).sort()).toEqual(['grammar', 'newWords', 'reading']);
    expect(
      choose({
        due: 0,
        newWaiting: 0,
        metWords: 0,
        available: { listening: 0, recall: 0, pinyin: 0, writing: 0, cloze: 0 },
        grammarReady: false,
        readingReady: false,
      }),
    ).toEqual([]);
  });

  it('completato resta completato, e il valore non supera il traguardo', () => {
    const plan: DailyPlan = {
      id: '2026-12-30',
      createdAt: T0,
      goals: [
        { kind: 'review', target: 5 },
        { kind: 'matching', target: 2 },
      ],
      done: [T1, null],
    };
    expect(goalStatus(plan, { ...EMPTY_TALLY, matchingRounds: 7 })).toEqual([
      { goal: plan.goals[0], value: 5, done: true },
      { goal: plan.goals[1], value: 2, done: true },
    ]);
  });

  it('due piani dello stesso giorno: vale il primo creato', () => {
    const a: DailyPlan = {
      id: 'x',
      createdAt: T0,
      goals: [{ kind: 'review', target: 5 }],
      done: [null],
    };
    const b: DailyPlan = {
      id: 'x',
      createdAt: T1,
      goals: [{ kind: 'grammar', target: 1 }],
      done: [T1],
    };
    expect(mergePlans(a, b)).toEqual({ ...a, done: [T1] });
    expect(mergePlans(b, a)).toEqual(mergePlans(a, b));
  });
});

describe('monete', () => {
  const none = { at: T1, days: [], weeks: [], generations: [], known: new Set<string>() };
  const sum = (moves: CoinMove[]) => moves.reduce((n, m) => n + m.amount, 0);

  it('tre obiettivi valgono 45 monete, una volta sola', () => {
    const days = [{ day: '2026-12-30', done: [true, true, true] }];
    const moves = dueCredits({ ...none, days });
    expect(sum(moves)).toBe(45);
    expect(dueCredits({ ...none, days, known: new Set(moves.map((m) => m.id)) })).toEqual(
      [],
    );
    expect(
      sum(dueCredits({ ...none, days: [{ day: 'x', done: [true, false, true] }] })),
    ).toBe(20);
  });

  it('non più di tre sfide pagate alla settimana, anche cambiando le competenze attive', () => {
    const weeks = [
      { week: '2026-12-28', done: ['recall', 'grammar', 'writing', 'hard'] as const },
    ].map((w) => ({ ...w, done: [...w.done] }));
    const moves = dueCredits({ ...none, weeks });
    expect(sum(moves)).toBe(3 * COINS.challenge);
    expect(
      dueCredits({ ...none, weeks, known: new Set(moves.map((m) => m.id)) }),
    ).toEqual([]);
  });

  it('25 monete ogni 25 parole e 100 per ogni forma nuova, per generazione', () => {
    const g = grow(born(), words(1, 60));
    const second = grow({ ...born({ generation: 2 }) }, words(1, 25));
    const moves = dueCredits({ ...none, generations: [g, second] });
    expect(moves.map((m) => m.id)).toEqual([
      'parole:25',
      'parole:50',
      'forma:1:carp',
      'forma:1:whiskered',
      'forma:2:carp',
    ]);
    expect(sum(moves)).toBe(350);
  });

  it('il saldo mostrato non va sotto zero', () => {
    const buy = (id: string, amount: number): CoinMove => ({
      id: `acquisto:${id}`,
      kind: 'purchase',
      amount,
      at: T1,
      ref: id,
    });
    const moves = [
      earned('benvenuto', 'welcome', 100, '', T0),
      buy('cappello_bambu', -80),
      buy('fiore_pesco', -100),
    ];
    expect(balanceOf(moves)).toBe(0);
    expect(ownedItems(moves, [])).toEqual(new Set(['cappello_bambu', 'fiore_pesco']));
  });
});

describe('negozio', () => {
  it('ogni oggetto è nel catalogo una volta, e nessuno è in vendita con soldi veri', () => {
    expect(ITEMS.map((i) => i.id)).toEqual([...ITEM_IDS]);
    expect(ITEMS.some((i) => i.price.kind === 'money')).toBe(false);
  });

  it('i premi si aprono con il primo drago e non si comprano', () => {
    const hat = itemById('cappello_primo')!;
    expect(purchaseProblem(hat, new Set(), 9999)).toBe('notForSale');
    expect(ownedItems([], [born()]).size).toBe(0);
    expect(ownedItems([], [grow(born(), words(1, 90))])).toEqual(
      new Set(['cappello_primo', 'porta_drago']),
    );
  });

  it('monete insufficienti e doppioni', () => {
    const hat = itemById('cappello_bambu')!;
    expect(purchaseProblem(hat, new Set(), 79)).toBe('coins');
    expect(purchaseProblem(hat, new Set(), 80)).toBeNull();
    expect(purchaseProblem(hat, new Set(['cappello_bambu']), 500)).toBe('owned');
  });

  it('un oggetto per posto, decorazioni insieme; ciò che non si possiede non si indossa', () => {
    const owned = new Set(ITEM_IDS);
    let look = toggleItem(EMPTY_LOOK, itemById('cappello_bambu')!);
    look = toggleItem(look, itemById('fiore_pesco')!);
    look = toggleItem(look, itemById('ponte')!);
    look = toggleItem(look, itemById('lanterne')!);
    expect(look).toMatchObject({ head: 'fiore_pesco', decor: ['ponte', 'lanterne'] });
    expect(readLook(look, owned)).toMatchObject({
      head: 'fiore_pesco',
      decor: ['lanterne', 'ponte'],
    });
    expect(readLook(look, new Set(['ponte']))).toEqual({
      ...EMPTY_LOOK,
      decor: ['ponte'],
    });
    expect(readLook('rotto', owned)).toEqual(EMPTY_LOOK);
    expect(toggleItem(look, itemById('fiore_pesco')!).head).toBeNull();
  });
});
