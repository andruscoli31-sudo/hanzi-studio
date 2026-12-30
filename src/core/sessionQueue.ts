// Coda della sessione così come la si studia: piano del giorno più giri di accoppiamento. La usano sia la sessione sia la Home, che quindi dicono lo stesso numero.
import { meaningText } from './lemmaText';
import { matchingPool, matchingRounds, planMatchingRounds } from './matchingPlan';
import { COMPETENCIES } from './model';
import type { Competency } from './model';
import { buildSessionPlan, similarityOf, spaceSimilar } from './studyQueue';
import type { QueueItem, QueueOptions, SessionPlan, StudyData } from './studyQueue';

export interface SessionQueue {
  plan: SessionPlan;
  /** I passaggi della sessione: un giro di accoppiamento conta uno. */
  queue: QueueItem[];
}

/** Parole per i giri: solo quelle con il testo che la variante chiede. */
const poolOf =
  (data: StudyData, introducing: ReadonlySet<string>) =>
  (variant: 'meaning' | 'pinyin') =>
    matchingPool(
      data.lemmas.filter((l) =>
        variant === 'meaning' ? meaningText(l).trim() !== '' : l.pinyin.trim() !== '',
      ),
      data.states,
      introducing,
    );

/** Solo giri di accoppiamento, con parole già incontrate: non introduce mai parole nuove. */
export function buildMatchingQueue(data: StudyData, rounds: number): QueueItem[] {
  return matchingRounds(rounds, poolOf(data, new Set()), similarityOf(data).similar);
}

export function buildSessionQueue(
  data: StudyData,
  opts: QueueOptions & { matching: boolean },
): SessionQueue {
  const plan = buildSessionPlan(data, opts);
  if (!opts.matching || !plan.items.length) return { plan, queue: plan.items };
  const similarity = similarityOf(data);
  const introducing = new Set(
    plan.items.filter((it) => it.bucket === 'new').map((it) => it.lemmaId),
  );
  // Accoppiamenti: circa il 15% dei passaggi, con parole nuove, vecchie e difficili. I giri possono
  // avvicinare parole simili: si ridistanziano.
  const rounds = planMatchingRounds(
    plan.items,
    poolOf(data, introducing),
    similarity.similar,
  );
  return { plan, queue: spaceSimilar(rounds, similarity) };
}

/** Passaggi per modalità, con gli accoppiamenti a parte: la somma è la lunghezza della coda. */
export function queueBreakdown(
  queue: readonly QueueItem[],
): { key: Competency | 'matching'; count: number }[] {
  const keys = [...COMPETENCIES, 'matching'] as const;
  return keys
    .map((key) => ({
      key,
      count: queue.filter((it) => (it.matching ? 'matching' : it.competency) === key)
        .length,
    }))
    .filter((x) => x.count > 0);
}
