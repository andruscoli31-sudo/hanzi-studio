// Obiettivi del giorno: tre, scelti alla prima apertura e fissi fino a mezzanotte. L'avanzamento viene dalle risposte registrate.
import { dayDate } from '../day';
import type { Competency } from '../model';

export const GOALS_PER_DAY = 3;
export const GOAL_RULES = {
  reviewMax: 40,
  /** Con meno scadute di così si passa alle parole nuove. */
  reviewMin: 5,
  newWords: 5,
  matchingRounds: 2,
  answers: 10,
  writing: 5,
  /** Risposte che servono per dire quale competenza è più debole. */
  qualityMin: 10,
  qualityDays: 14,
  /** Parole già incontrate che bastano per un giro di accoppiamento. */
  matchingWords: 4,
} as const;

/** Competenze tra cui si cerca il punto debole. */
export const WEAK_COMPETENCIES = [
  'listening',
  'recall',
  'pinyin',
  'writing',
  'cloze',
] as const satisfies readonly Competency[];
export type WeakCompetency = (typeof WEAK_COMPETENCIES)[number];

export type Goal =
  | { kind: 'review' | 'newWords' | 'matching' | 'grammar' | 'reading'; target: number }
  | { kind: 'competency'; competency: WeakCompetency; target: number };

/** Il piano di un giorno: una riga nella tabella `dailyPlans`. */
export interface DailyPlan {
  /** AAAA-MM-GG. */
  id: string;
  createdAt: string;
  goals: Goal[];
  /** Quando è stato completato ogni obiettivo: resta anche se la risposta si annulla. */
  done: (string | null)[];
}

export interface GoalInput {
  day: string;
  /** Carte scadute che si possono davvero studiare. */
  due: number;
  /** Ripassi già fatti oggi, contati come nel limite giornaliero. */
  reviewed: number;
  /** Limite dei ripassi al giorno: 0 = nessuno. */
  reviewLimit: number;
  /** Parole mai viste pronte in archivio. */
  newWaiting: number;
  introduced: number;
  newLimit: number;
  /** Parole già incontrate. */
  metWords: number;
  /** Giri di accoppiamento accesi nelle impostazioni. */
  matching: boolean;
  competencies: readonly Competency[];
  /** Carte che si possono fare oggi per competenza, comprese quelle già fatte. */
  available: Readonly<Record<WeakCompetency, number>>;
  /** Risposte degli ultimi 14 giorni e quante con voto almeno 3. */
  quality: Readonly<Record<WeakCompetency, { answers: number; good: number }>>;
  /** Obiettivi di ieri e dell'altro ieri. */
  previous: readonly (readonly Goal[])[];
  grammarReady: boolean;
  readingReady: boolean;
}

export const answersFor = (c: WeakCompetency): number =>
  c === 'writing' ? GOAL_RULES.writing : GOAL_RULES.answers;

const dayNumber = (day: string) => Math.round(dayDate(day).getTime() / 86_400_000);

function reviewGoal(i: GoalInput): Goal | null {
  const cap = Math.min(GOAL_RULES.reviewMax, i.reviewLimit || Infinity);
  const target = Math.min(cap, i.reviewed + i.due);
  return i.due > 0 && target > i.reviewed ? { kind: 'review', target } : null;
}

const canMatch = (i: GoalInput) => i.matching && i.metWords >= GOAL_RULES.matchingWords;
const matchingGoal = (i: GoalInput): Goal | null =>
  canMatch(i) ? { kind: 'matching', target: GOAL_RULES.matchingRounds } : null;

function firstGoal(i: GoalInput): Goal | null {
  const review = reviewGoal(i);
  if (review && review.target >= GOAL_RULES.reviewMin) return review;
  const room = Math.min(i.newWaiting, Math.max(0, i.newLimit - i.introduced));
  const target = Math.min(GOAL_RULES.newWords, i.introduced + room);
  if (target > i.introduced) return { kind: 'newWords', target };
  return matchingGoal(i) ?? review;
}

/** La più debole tra quelle fattibili; senza dati sufficienti, a rotazione. Mai la stessa per tre giorni di fila. */
function weakGoal(i: GoalInput): Goal | null {
  const of = (goals: readonly Goal[] | undefined) =>
    goals?.flatMap((g) => (g.kind === 'competency' ? g.competency : [])) ?? [];
  const twice = of(i.previous[0]).filter((c) => of(i.previous[1]).includes(c));
  const feasible = WEAK_COMPETENCIES.filter(
    (c) =>
      i.competencies.includes(c) && i.available[c] >= answersFor(c) && !twice.includes(c),
  );
  if (!feasible.length) return null;
  const share = (c: WeakCompetency) => i.quality[c].good / i.quality[c].answers;
  const measured = feasible.filter((c) => i.quality[c].answers >= GOAL_RULES.qualityMin);
  const competency = measured.length
    ? measured.reduce((a, b) => (share(b) < share(a) ? b : a))
    : feasible[dayNumber(i.day) % feasible.length];
  return { kind: 'competency', competency, target: answersFor(competency) };
}

/** Vario: accoppiamento, grammatica, lettura, scrittura, a rotazione tra quelli fattibili e non già presi. */
function variedGoal(i: GoalInput, taken: readonly Goal[]): Goal | null {
  const has = (test: (g: Goal) => boolean) => taken.some(test);
  const options: (() => Goal | null)[] = [
    () => (has((g) => g.kind === 'matching') ? null : matchingGoal(i)),
    () =>
      i.grammarReady && !has((g) => g.kind === 'grammar')
        ? { kind: 'grammar', target: 1 }
        : null,
    () =>
      i.readingReady && !has((g) => g.kind === 'reading')
        ? { kind: 'reading', target: 1 }
        : null,
    () =>
      i.competencies.includes('writing') &&
      i.available.writing >= GOAL_RULES.writing &&
      !has((g) => g.kind === 'competency' && g.competency === 'writing')
        ? { kind: 'competency', competency: 'writing', target: GOAL_RULES.writing }
        : null,
  ];
  const start = dayNumber(i.day);
  for (let n = 0; n < options.length; n++) {
    const goal = options[(start + n) % options.length]();
    if (goal) return goal;
  }
  return null;
}

/** Tre obiettivi fattibili con ciò che c'è; meno di tre solo se davvero non c'è altro da proporre. */
export function chooseGoals(input: GoalInput): Goal[] {
  const goals: Goal[] = [];
  const add = (g: Goal | null) => g && goals.push(g);
  add(firstGoal(input));
  add(weakGoal(input));
  while (goals.length < GOALS_PER_DAY) if (!add(variedGoal(input, goals))) break;
  return goals;
}

/** Che cosa si è fatto in un giorno, da qualunque strada. Il ripasso infinito non c'è. */
export interface DayTally {
  reviewed: number;
  introduced: number;
  matchingRounds: number;
  byCompetency: Partial<Record<Competency, number>>;
  grammar: number;
  readings: number;
}
export const EMPTY_TALLY: DayTally = {
  reviewed: 0,
  introduced: 0,
  matchingRounds: 0,
  byCompetency: {},
  grammar: 0,
  readings: 0,
};

export function goalValue(goal: Goal, tally: DayTally): number {
  const value = {
    review: () => tally.reviewed,
    newWords: () => tally.introduced,
    matching: () => tally.matchingRounds,
    grammar: () => tally.grammar,
    reading: () => tally.readings,
    competency: () =>
      goal.kind === 'competency' ? (tally.byCompetency[goal.competency] ?? 0) : 0,
  }[goal.kind]();
  return Math.min(goal.target, value);
}

export interface GoalStatus {
  goal: Goal;
  value: number;
  done: boolean;
}

/** Un obiettivo completato resta completato, anche se poi una risposta si annulla. */
export function goalStatus(plan: DailyPlan, tally: DayTally): GoalStatus[] {
  return plan.goals.map((goal, i) => {
    const value = goalValue(goal, tally);
    const done = !!plan.done[i] || value >= goal.target;
    return { goal, value: done ? goal.target : value, done };
  });
}

/** Il piano è uno solo: vale quello creato prima; gli obiettivi già completati altrove restano completati. */
export function mergePlans(a: DailyPlan, b: DailyPlan): DailyPlan {
  const key = (p: DailyPlan) => `${p.createdAt}|${JSON.stringify(p.goals)}`;
  const first = key(a) <= key(b) ? a : b;
  return {
    ...first,
    done: first.goals.map((_, i) => {
      const dates = [a.done[i], b.done[i]].filter((d): d is string => !!d).sort();
      return dates[0] ?? null;
    }),
  };
}
