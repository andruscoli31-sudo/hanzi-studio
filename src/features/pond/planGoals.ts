// Obiettivi del giorno: che cosa si può fare davvero con l'archivio, la voce e il catalogo di questo dispositivo, e dove porta ogni obiettivo.
import { listeningSources } from '../../app/wordRecordings';
import { loadStudySettings } from '../../app/useStudySettings';
import { pendingToday } from '../../core/activities';
import type { CatalogDialogue, CatalogText } from '../../core/catalogo';
import { catalogTextId } from '../../core/catalogoArchivio';
import { dayKey } from '../../core/day';
import { grammarQueue } from '../../core/grammar';
import { SETTING_START_LEVEL } from '../../core/hskAuto';
import { GOAL_RULES, WEAK_COMPETENCIES } from '../../core/pond/goals';
import type { Goal, GoalInput, GoalStatus, WeakCompetency } from '../../core/pond/goals';
import { buildMatchingQueue } from '../../core/sessionQueue';
import { buildSessionPlan } from '../../core/studyQueue';
import type { DataServices } from '../../data';
import type { CatalogSource } from '../../data/catalogo';
import type { GoalFacts } from '../../data/pond';
import type { ArchiveRepository } from '../../data/repository';

type Services = Pick<DataServices, 'repo' | 'catalog'>;

/** Una cosa da leggere: già in archivio, un'attività dell'AI, oppure un testo del catalogo da aprire. */
type Reading =
  | { kind: 'activity' | 'text'; id: string }
  | { kind: 'catalog'; item: CatalogText | CatalogDialogue };

/** Il prossimo testo o dialogo non ancora letto: prima quelli dell'utente, poi il catalogo dal suo livello. */
export async function nextReading({ repo, catalog }: Services): Promise<Reading | null> {
  const activity = pendingToday(await repo.listActivities(), dayKey(new Date())).find(
    (r) => r.activity.kind === 'reading' || r.activity.kind === 'dialogue',
  );
  if (activity) return { kind: 'activity', id: activity.activity.id };
  const [read, texts] = await Promise.all([repo.pond.readTextIds(), repo.listTexts()]);
  const own = texts.find((t) => !read.has(t.id));
  if (own) return { kind: 'text', id: own.id };
  return nextCatalogText(catalog, read, await startLevel(repo));
}

const startLevel = async (repo: ArchiveRepository): Promise<number> =>
  (await repo.getSetting<number>(SETTING_START_LEVEL)) ?? 1;

async function nextCatalogText(
  catalog: CatalogSource,
  read: ReadonlySet<string>,
  from: number,
): Promise<Reading | null> {
  const levels = ([1, 2, 3, 4, 5, 6, 7] as const).filter((l) => l >= Math.min(from, 7));
  for (const level of levels)
    for (const type of ['testi', 'dialoghi'] as const) {
      // Senza rete e senza copia il catalogo non risponde: semplicemente non c'è niente da proporre.
      const items = await catalog.load(type, level).catch(() => []);
      const item = items.find((i) => !read.has(catalogTextId(i.id)));
      if (item) return { kind: 'catalog', item };
    }
  return null;
}

async function nextGrammar({ repo, catalog }: Services): Promise<string | null> {
  const cards = await catalog.grammar().catch(() => []);
  const [states, choices] = await Promise.all([
    repo.listGrammarStates(),
    repo.grammarChoices(),
  ]);
  return grammarQueue(cards, states, new Date(), choices)[0]?.id ?? null;
}

/** Completa ciò che l'archivio sa già con quello che si può studiare davvero oggi. */
export async function goalInput(
  services: Services,
  facts: GoalFacts,
): Promise<GoalInput> {
  const { repo } = services;
  const now = new Date();
  const settings = await loadStudySettings(repo);
  const stored = await repo.loadStudyData(now);
  const data = { ...stored, ...(await listeningSources(stored.lemmas, settings)) };
  const plan = (enabled: readonly (typeof settings.competencies)[number][]) =>
    buildSessionPlan(data, {
      now,
      newPerDay: settings.newCardsPerDay,
      sessionMinutes: 600,
      enabled,
    });
  const all = plan(settings.competencies);
  const met = new Set(data.states.map((s) => s.lemmaId));
  const { tally } = facts;
  const available = {} as Record<WeakCompetency, number>;
  for (const c of WEAK_COMPETENCIES)
    available[c] = settings.competencies.includes(c)
      ? (tally.byCompetency[c] ?? 0) +
        buildSessionPlan(data, {
          now,
          newPerDay: 0,
          sessionMinutes: 600,
          enabled: [c],
          includeNew: false,
        }).items.length
      : 0;
  const [grammar, reading] = await Promise.all([
    nextGrammar(services),
    nextReading(services),
  ]);
  return {
    day: facts.day,
    due: all.dueTotal,
    reviewed: tally.reviewed,
    reviewLimit: settings.reviewsPerDay,
    newWaiting: all.newAvailable,
    introduced: tally.introduced,
    newLimit: settings.newCardsPerDay,
    metWords: data.lemmas.filter((l) => met.has(l.id)).length,
    matching:
      settings.matching &&
      buildMatchingQueue(data, GOAL_RULES.matchingRounds).length >=
        GOAL_RULES.matchingRounds,
    competencies: settings.competencies,
    available,
    quality: facts.quality,
    previous: facts.previous,
    grammarReady: grammar !== null,
    readingReady: reading !== null,
  };
}

const session = (query: string) => `/allenamento/sessione?${query}`;

/** Dove porta un obiettivo: l'esercizio già filtrato, con quello che manca. */
export async function goalPath(
  services: Services,
  { goal, value }: GoalStatus,
): Promise<string> {
  // Un obiettivo già completato si può riaprire: una dose intera.
  const left = value >= goal.target ? goal.target : goal.target - value;
  switch (goal.kind) {
    case 'review':
      return session('modo=oggi');
    case 'newWords':
      return session(`modo=allenamento&estato=new&max=${left}`);
    case 'matching':
      return session(`modo=allenamento&giri=${left}`);
    case 'competency':
      return session(`modo=allenamento&c=${goal.competency}&nuovi=0&max=${left}`);
    case 'grammar': {
      const id = await nextGrammar(services);
      return id ? `/allenamento/grammatica/${id}?obiettivo=1` : '/allenamento/grammatica';
    }
    case 'reading': {
      const next = await nextReading(services);
      if (!next) return '/immersione';
      if (next.kind === 'activity') return `/attivita/${next.id}`;
      const id =
        next.kind === 'catalog'
          ? (await services.repo.openCatalogText(next.item)).id
          : next.id;
      return `/immersione/testo/${id}?obiettivo=1`;
    }
  }
}

/** Testo dell'obiettivo: chiave di traduzione. */
export const goalLabelKey = (g: Goal): string =>
  g.kind === 'competency' ? `goals.do.${g.competency}` : `goals.do.${g.kind}`;

/** Carattere del riquadro accanto all'obiettivo. */
export const goalSeal = (g: Goal): string =>
  ({
    review: '复',
    newWords: '新',
    matching: '配',
    grammar: '法',
    reading: '读',
    listening: '听',
    recall: '忆',
    pinyin: '音',
    writing: '写',
    cloze: '填',
  })[g.kind === 'competency' ? g.competency : g.kind];
