// Obiettivi del giorno, mascotte e monete nell'archivio. Legge risposte e stati, scrive solo nelle proprie tabelle e nel log degli eventi.
import { weekStart, weeklyChallenges } from '../core/challenges';
import type { ChallengeId } from '../core/challenges';
import { addDays, dayDate, dayKey } from '../core/day';
import { COMPETENCIES } from '../core/model';
import type { ArchiveEvent, EntityType, EventType, SrsState } from '../core/model';
import type { Scored } from '../core/points';
import { COINS, COIN_IDS, balanceOf, dueCredits, earned } from '../core/pond/coins';
import type { CoinMove } from '../core/pond/coins';
import {
  GOAL_RULES,
  WEAK_COMPETENCIES,
  chooseGoals,
  goalStatus,
} from '../core/pond/goals';
import type {
  DailyPlan,
  DayTally,
  Goal,
  GoalInput,
  GoalStatus,
  WeakCompetency,
} from '../core/pond/goals';
import {
  MASCOT_NAME,
  advance,
  canHatch,
  cleanName,
  currentForm,
  hatchOptions,
  levelOptions,
  newGeneration,
  progressOf,
  retarget,
} from '../core/pond/mascot';
import type {
  LevelOption,
  MascotForm,
  MascotGeneration,
  MascotProgress,
  TargetLevel,
} from '../core/pond/mascot';
import {
  SETTING_LOOK,
  itemById,
  ownedItems,
  purchaseProblem,
  readLook,
} from '../core/pond/shop';
import type { ItemId, Look } from '../core/pond/shop';
import { SETTING_POINTS_GOAL, readPointsGoal } from '../core/points';
import { groupStates, knowledgeOf } from '../core/reader';
import { CONSOLIDATED_DAYS } from '../core/statsBoxes';
import { cleanCompetencies, SETTING_COMPETENCIES } from '../core/studySettings';
import type { HanziDb } from './db';
import { loadHskIndex } from './hskList';

export interface PondDeps {
  db: HanziDb;
  now: () => Date;
  /** Prepara l'identificativo del dispositivo prima di una transazione. */
  ready: () => Promise<unknown>;
  log: (
    type: EventType,
    entityType: EntityType,
    entityId: string,
    payload: unknown,
  ) => Promise<ArchiveEvent>;
  notify: () => void;
  scoredSince: (day: string) => Promise<Scored[]>;
  /** Risposte del ripasso infinito salvate come normali: per gli obiettivi non contano. */
  extraReviewIds: (fromIso: string) => Promise<Set<string>>;
}

/** Ciò che l'archivio sa per scegliere gli obiettivi; il resto lo aggiunge chi conosce voce e catalogo. */
export interface GoalFacts {
  day: string;
  tally: DayTally;
  quality: GoalInput['quality'];
  previous: Goal[][];
}

export interface TodayGoals {
  plan: DailyPlan;
  goals: GoalStatus[];
}

/** Che cosa è appena successo: serve alle feste e ai salti della carpa. */
export interface Settled {
  /** Obiettivi completati adesso, per esempio `2026-12-30` e posizione da 0. */
  goals: { day: string; index: number }[];
  moves: CoinMove[];
  forms: { generation: number; form: MascotForm }[];
}

export interface PondState {
  /** Dalla prima all'ultima; quella di adesso è l'ultima. */
  generations: MascotGeneration[];
  current: MascotGeneration;
  progress: MascotProgress;
  /** Dal più recente. */
  moves: CoinMove[];
  balance: number;
  owned: Set<ItemId>;
  look: Look;
  levels: LevelOption[];
  /** Porte più alte per un avannotto nuovo: vuoto finché non è un drago. */
  hatch: LevelOption[];
  /** Prima forma da festeggiare a schermo intero, se c'è. */
  toCelebrate: { generation: number; form: MascotForm } | null;
}

/** Quanto indietro servono le risposte: la settimana scorsa più le quattro di confronto. */
const HISTORY_DAYS = 42;

const dayStart = (day: string): Date => {
  const d = dayDate(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

export class PondStore {
  private planning: Promise<DailyPlan> | null = null;
  private settling: Promise<Settled> | null = null;

  constructor(private readonly deps: PondDeps) {}

  private get db(): HanziDb {
    return this.deps.db;
  }
  private today(): string {
    return dayKey(this.deps.now());
  }
  private iso(): string {
    return this.deps.now().toISOString();
  }

  // ---------- obiettivi del giorno ----------

  private async tally(day: string, states?: readonly SrsState[]): Promise<DayTally> {
    const { db } = this;
    const from = dayStart(day).toISOString();
    const to = dayStart(addDays(day, 1)).toISOString();
    const inDay = (at: string | null | undefined) => !!at && at >= from && at < to;
    const [all, extra, grammar, texts, activities, progress] = await Promise.all([
      db.reviews.where('answeredAt').between(from, to, true, false).toArray(),
      this.deps.extraReviewIds(from),
      db.grammarReviews.where('answeredAt').between(from, to, true, false).count(),
      db.events.where('type').equals('text.read').toArray(),
      db.activities.toArray(),
      db.activityProgress.toArray(),
    ]);
    const reviews = all.filter((r) => !extra.has(r.id));
    // Come nella coda: una parola è «già incontrata» se il suo primo stato è di un giorno prima.
    const firstSeen = new Map<string, string>();
    for (const s of states ??
      (await db.srsStates
        .where('lemmaId')
        .anyOf([...new Set(reviews.map((r) => r.lemmaId))])
        .toArray())) {
      const old = firstSeen.get(s.lemmaId);
      if (!old || s.createdAt < old) firstSeen.set(s.lemmaId, s.createdAt);
    }
    const byCompetency: DayTally['byCompetency'] = {};
    for (const r of reviews)
      byCompetency[r.competency] = (byCompetency[r.competency] ?? 0) + 1;
    const kindOf = new Map(activities.map((a) => [a.id, a.kind]));
    const read = progress.filter(
      (p) =>
        inDay(p.completedAt) && ['reading', 'dialogue'].includes(kindOf.get(p.id) ?? ''),
    ).length;
    return {
      reviewed: reviews.filter((r) => (firstSeen.get(r.lemmaId) ?? '') < from).length,
      introduced: new Set(
        reviews.filter((r) => inDay(firstSeen.get(r.lemmaId))).map((r) => r.lemmaId),
      ).size,
      matchingRounds: new Set(reviews.flatMap((r) => r.roundId ?? [])).size,
      byCompetency,
      grammar,
      readings:
        read +
        new Set(texts.filter((e) => inDay(e.createdAt)).map((e) => e.entityId)).size,
    };
  }

  private async facts(day: string): Promise<GoalFacts> {
    const from = dayStart(addDays(day, -GOAL_RULES.qualityDays)).toISOString();
    const [tally, recent, extra, before] = await Promise.all([
      this.tally(day),
      this.db.reviews.where('answeredAt').aboveOrEqual(from).toArray(),
      this.deps.extraReviewIds(from),
      this.db.dailyPlans.bulkGet([addDays(day, -1), addDays(day, -2)]),
    ]);
    const quality = Object.fromEntries(
      WEAK_COMPETENCIES.map((c) => [c, { answers: 0, good: 0 }]),
    ) as Record<WeakCompetency, { answers: number; good: number }>;
    for (const r of recent) {
      const q = quality[r.competency as WeakCompetency];
      if (!q || extra.has(r.id)) continue;
      q.answers++;
      if (r.rating >= 3) q.good++;
    }
    return { day, tally, quality, previous: before.map((p) => p?.goals ?? []) };
  }

  /**
   * Il piano di oggi. La prima volta lo crea con `complete`, che aggiunge ciò che l'archivio non sa (voce del
   * telefono, catalogo); poi resta quello fino a mezzanotte.
   */
  openGoals(complete: (facts: GoalFacts) => Promise<GoalInput>): Promise<DailyPlan> {
    this.planning ??= this.createPlan(complete).finally(() => {
      this.planning = null;
    });
    return this.planning;
  }

  private async createPlan(
    complete: (facts: GoalFacts) => Promise<GoalInput>,
  ): Promise<DailyPlan> {
    const { db } = this;
    const day = this.today();
    const found = await db.dailyPlans.get(day);
    if (found) return found;
    const goals = chooseGoals(await complete(await this.facts(day)));
    const plan: DailyPlan = {
      id: day,
      createdAt: this.iso(),
      goals,
      done: goals.map(() => null),
    };
    // Un archivio ancora vuoto non ha niente da proporre: si riprova dopo la prima parola.
    if (!goals.length) return plan;
    await this.deps.ready();
    const saved = await db.transaction('rw', [db.dailyPlans, db.events], async () => {
      const there = await db.dailyPlans.get(day);
      if (there) return there;
      await db.dailyPlans.add(plan);
      await this.deps.log('goals.planned', 'day', day, { goals });
      return plan;
    });
    this.deps.notify();
    return saved;
  }

  /** Obiettivi di oggi con l'avanzamento, oppure null se il piano non c'è ancora. */
  async goals(): Promise<TodayGoals | null> {
    const day = this.today();
    const plan = await this.db.dailyPlans.get(day);
    if (!plan) return null;
    return { plan, goals: goalStatus(plan, await this.tally(day)) };
  }

  /** «Ho finito di leggere»: solo un evento, nessuno stato di ripasso. */
  async markTextRead(textId: string): Promise<void> {
    await this.deps.ready();
    await this.deps.log('text.read', 'text', textId, {});
    this.deps.notify();
  }

  /** Testi già dichiarati letti. */
  async readTextIds(): Promise<Set<string>> {
    const events = await this.db.events.where('type').equals('text.read').toArray();
    return new Set(events.map((e) => e.entityId));
  }

  // ---------- accrediti ----------

  /** Parole consolidate adesso, per caratteri: la stessa misura dei traguardi. */
  private async consolidated(): Promise<Set<string>> {
    const [lemmas, states] = await Promise.all([
      this.db.lemmas.toArray(),
      this.db.srsStates.toArray(),
    ]);
    const byLemma = groupStates(states);
    return new Set(
      lemmas
        .filter(
          (l) => !l.archived && knowledgeOf(l.id, byLemma, CONSOLIDATED_DAYS) === 'known',
        )
        .map((l) => l.simplified),
    );
  }

  /** Sfide completate in una settimana. Quelle già complete prima dell'attivazione non contano. */
  private async challengesDone(
    weeks: readonly string[],
    since: string,
  ): Promise<{ week: string; done: ChallengeId[] }[]> {
    if (!weeks.length) return [];
    const [scored, days, competencies, goalSetting] = await Promise.all([
      this.deps.scoredSince(addDays(this.today(), 1 - HISTORY_DAYS)),
      this.db.days.toArray(),
      this.db.settings.get(SETTING_COMPETENCIES),
      this.db.settings.get(SETTING_POINTS_GOAL),
    ]);
    const points = new Map<string, number>();
    for (const s of scored) points.set(s.day, (points.get(s.day) ?? 0) + s.points);
    const goal = readPointsGoal(goalSetting?.value);
    const goalDays = days
      .filter((d) => Math.max(points.get(d.id) ?? 0, d.points ?? 0) >= (d.goal ?? goal))
      .map((d) => d.id);
    const enabled = competencies
      ? cleanCompetencies(competencies.value)
      : [...COMPETENCIES];
    const doneOf = (week: string, before?: string) =>
      weeklyChallenges({
        day: week,
        scored: before ? scored.filter((s) => s.day < before) : scored,
        goalDays: before ? goalDays.filter((d) => d < before) : goalDays,
        competencies: enabled,
      })
        .filter((c) => c.done)
        .map((c) => c.id);
    return weeks.map((week) => {
      const early = week < since ? doneOf(week, since) : [];
      return { week, done: doneOf(week).filter((id) => !early.includes(id)) };
    });
  }

  /**
   * Segna gli obiettivi completati, fa crescere la carpa e scrive le monete maturate: oggi, ieri, questa
   * settimana e la scorsa. Rifarlo non cambia niente. Prima dell'attivazione segna solo gli obiettivi.
   */
  settle(): Promise<Settled> {
    this.settling ??= this.runSettle().finally(() => {
      this.settling = null;
    });
    return this.settling;
  }

  private async runSettle(): Promise<Settled> {
    const { db } = this;
    const out: Settled = { goals: [], moves: [], forms: [] };
    const today = this.today();
    const days = [addDays(today, -1), today];
    await this.deps.ready();
    const completed: { day: string; index: number }[] = [];
    for (const plan of await db.dailyPlans.bulkGet(days)) {
      if (!plan || plan.done.every(Boolean)) continue;
      goalStatus(plan, await this.tally(plan.id)).forEach((g, index) => {
        if (g.done && !plan.done[index]) completed.push({ day: plan.id, index });
      });
    }
    const first = await db.mascots.get('1');
    const [index, consolidated] = first
      ? await Promise.all([loadHskIndex(), this.consolidated()])
      : [null, null];
    const since = first && dayKey(new Date(first.activatedAt));
    const week = weekStart(today);
    const weeks = since
      ? await this.challengesDone(
          [addDays(week, -7), week].filter((w) => addDays(w, 7) > since),
          since,
        )
      : [];

    await db.transaction(
      'rw',
      [db.dailyPlans, db.mascots, db.coinMoves, db.events],
      async () => {
        const at = this.iso();
        for (const { day, index: i } of completed) {
          const plan = await db.dailyPlans.get(day);
          if (!plan || plan.done[i] || !plan.goals[i]) continue;
          const done = plan.goals.map((_, n) => (n === i ? at : (plan.done[n] ?? null)));
          await db.dailyPlans.put({ ...plan, done });
          await this.deps.log('goal.completed', 'day', day, {
            index: i,
            goal: plan.goals[i],
          });
          out.goals.push({ day, index: i });
        }
        const old = await db.mascots.toArray();
        if (!index || !consolidated || !since || !old.length) return;
        const last = Math.max(...old.map((g) => g.generation));
        const generations: MascotGeneration[] = [];
        for (const g of old) {
          // La prima generazione continua a contare le parole per le monete, anche quando ne cresce un'altra.
          const active = g.generation === last || g.generation === 1;
          const next = active ? advance(g, index, consolidated, at) : g;
          generations.push(next);
          if (next === g) continue;
          await db.mascots.put(next);
          for (const form of Object.keys(next.reached) as MascotForm[]) {
            if (g.reached[form]) continue;
            await this.deps.log('mascot.form', 'mascot', g.id, { form });
            out.forms.push({ generation: g.generation, form });
          }
        }
        const plans = await db.dailyPlans.bulkGet(days.filter((d) => d >= since));
        const known = new Set(
          (await db.coinMoves.toCollection().primaryKeys()) as string[],
        );
        const moves = dueCredits({
          at,
          days: plans.flatMap((p) =>
            p ? [{ day: p.id, done: p.goals.map((_, i) => !!p.done[i]) }] : [],
          ),
          weeks,
          generations,
          known,
        });
        await this.writeMoves(moves);
        out.moves = moves;
      },
    );
    if (out.goals.length || out.moves.length || out.forms.length) this.deps.notify();
    return out;
  }

  /** Dentro una transazione su `coinMoves` ed `events`. */
  private async writeMoves(moves: readonly CoinMove[]): Promise<void> {
    await this.db.coinMoves.bulkAdd([...moves]);
    for (const m of moves) await this.deps.log('coins.moved', 'coins', m.id, m);
  }

  // ---------- mascotte ----------

  /** La mascotte è già nata (qui o su un altro dispositivo): la leggenda è stata vista. */
  async isActive(): Promise<boolean> {
    return (await this.db.mascots.count()) > 0;
  }

  /** Livelli da scegliere nell'introduzione. */
  async levels(): Promise<LevelOption[]> {
    const [index, consolidated] = await Promise.all([
      loadHskIndex(),
      this.consolidated(),
    ]);
    return levelOptions(index, consolidated);
  }

  /** Fine dell'introduzione: nasce la prima carpa e arriva il regalo. Rifarlo non cambia niente. */
  async activate(input: { name?: string; level: TargetLevel }): Promise<void> {
    const { db } = this;
    await this.deps.ready();
    const consolidated = await this.consolidated();
    await db.transaction('rw', [db.mascots, db.coinMoves, db.events], async () => {
      if (await db.mascots.count()) return;
      const at = this.iso();
      const g = newGeneration({
        generation: 1,
        name: cleanName(input.name ?? '') ?? MASCOT_NAME.default,
        level: input.level,
        consolidated,
        at,
      });
      await db.mascots.add(g);
      await this.deps.log('mascot.born', 'mascot', g.id, {
        name: g.name,
        level: g.level,
        baseline: g.baseline.length,
      });
      const id = COIN_IDS.welcome();
      if (!(await db.coinMoves.get(id)))
        await this.writeMoves([earned(id, 'welcome', COINS.welcome, '', at)]);
    });
    this.deps.notify();
  }

  /** Modifica la generazione di adesso nella stessa transazione in cui la legge. */
  private async change(
    edit: (g: MascotGeneration, at: string) => MascotGeneration,
    type: EventType,
    payload: unknown,
  ): Promise<void> {
    const { db } = this;
    await this.deps.ready();
    await db.transaction('rw', [db.mascots, db.events], async () => {
      const all = await db.mascots.toArray();
      const g = all.sort((a, b) => b.generation - a.generation)[0];
      if (!g) throw new Error('Mascotte non ancora attiva');
      await db.mascots.put(edit(g, this.iso()));
      await this.deps.log(type, 'mascot', g.id, payload);
    });
    this.deps.notify();
  }

  async rename(value: string): Promise<void> {
    const name = cleanName(value);
    if (!name) throw new Error('Nome non valido');
    await this.change((g, at) => ({ ...g, name, nameAt: at }), 'mascot.renamed', {
      name,
    });
  }

  async setLevel(level: TargetLevel): Promise<void> {
    const [index, consolidated] = await Promise.all([
      loadHskIndex(),
      this.consolidated(),
    ]);
    if (!levelOptions(index, consolidated).find((o) => o.level === level)?.allowed)
      throw new Error('Traguardo non ammesso');
    await this.change(
      (g, at) => retarget(g, level, index, consolidated, at),
      'mascot.target',
      { level },
    );
  }

  /** Il drago resta nello stagno e nasce un avannotto, con un nuovo elenco di partenza. */
  async hatch(input: { name?: string; level: TargetLevel }): Promise<void> {
    const { db } = this;
    await this.deps.ready();
    const consolidated = await this.consolidated();
    await db.transaction('rw', [db.mascots, db.events], async () => {
      const all = await db.mascots.toArray();
      const parent = all.sort((a, b) => b.generation - a.generation)[0];
      if (!parent || !canHatch(parent, input.level))
        throw new Error('Traguardo non ammesso');
      const g = newGeneration({
        generation: parent.generation + 1,
        name: cleanName(input.name ?? '') ?? MASCOT_NAME.default,
        level: input.level,
        consolidated,
        at: this.iso(),
      });
      await db.mascots.add(g);
      await this.deps.log('mascot.born', 'mascot', g.id, {
        name: g.name,
        level: g.level,
        baseline: g.baseline.length,
      });
    });
    this.deps.notify();
  }

  /** La forma nuova è stata festeggiata: l'animazione non si ripete da sola. */
  async celebrate(generation: number, form: MascotForm): Promise<void> {
    const { db } = this;
    await db.transaction('rw', db.mascots, async () => {
      const g = await db.mascots.get(String(generation));
      if (g && !g.celebrated.includes(form))
        await db.mascots.put({ ...g, celebrated: [...g.celebrated, form] });
    });
    this.deps.notify();
  }

  // ---------- stagno ----------

  /** Tutto ciò che si vede nello stagno, oppure null se la mascotte non è ancora nata. */
  async state(): Promise<PondState | null> {
    const { db } = this;
    const generations = (await db.mascots.toArray()).sort(
      (a, b) => a.generation - b.generation,
    );
    const current = generations.at(-1);
    if (!current) return null;
    const [index, consolidated, moves, look] = await Promise.all([
      loadHskIndex(),
      this.consolidated(),
      db.coinMoves.toArray(),
      db.settings.get(SETTING_LOOK),
    ]);
    moves.sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
    const owned = ownedItems(moves, generations);
    const levels = levelOptions(index, consolidated);
    const waiting = generations.flatMap((g) => {
      const form = currentForm(g);
      return g.celebrated.includes(form) ? [] : [{ generation: g.generation, form }];
    });
    return {
      generations,
      current,
      progress: progressOf(current, index),
      moves,
      balance: balanceOf(moves),
      owned,
      look: readLook(look?.value, owned),
      levels,
      hatch: hatchOptions(current, levels),
      toCelebrate: waiting[0] ?? null,
    };
  }

  /** Compra un oggetto con le monete. Un doppio tocco o due schede aperte non lo comprano due volte. */
  async buy(id: ItemId): Promise<void> {
    const { db } = this;
    const item = itemById(id);
    if (!item) throw new Error('Oggetto sconosciuto');
    await this.deps.ready();
    await db.transaction('rw', [db.mascots, db.coinMoves, db.events], async () => {
      const [moves, generations] = await Promise.all([
        db.coinMoves.toArray(),
        db.mascots.toArray(),
      ]);
      const problem = purchaseProblem(
        item,
        ownedItems(moves, generations),
        balanceOf(moves),
      );
      if (problem) throw new Error(`Acquisto non possibile: ${problem}`);
      const amount = item.price.kind === 'coins' ? -item.price.amount : 0;
      await this.writeMoves([
        { id: COIN_IDS.purchase(id), kind: 'purchase', amount, at: this.iso(), ref: id },
      ]);
    });
    this.deps.notify();
  }

  async setLook(look: Look): Promise<void> {
    await this.db.settings.put({ key: SETTING_LOOK, value: look });
    this.deps.notify();
  }
}
