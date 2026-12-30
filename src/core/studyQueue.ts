// Costruzione della coda di ripasso: ordine lessicografico (scadenze, errori, debolezze, nuovi) con vincoli di varietà.
import { charsToWrite } from './handwriting';
import { COMPETENCIES } from './model';
import type { Competency, Lemma, ReviewRecord, SrsState } from './model';
import { buildSimilarity } from './similarity';
import type { SimilarPair, Similarity } from './similarity';
import { SIMILAR_GAP, spaceOut } from './spacing';

export type Bucket = 'due' | 'error' | 'weak' | 'new';
/** Ordine di priorità: i primi hanno la precedenza assoluta sugli ultimi (nessun peso numerico). */
export const BUCKET_ORDER: Bucket[] = ['due', 'error', 'weak', 'new'];

/** Una proposta di esercizio. */
export interface QueueItem {
  lemmaId: string;
  competency: Competency;
  bucket: Bucket;
  /** Giro di accoppiamento: sei parole, una risposta per coppia. Assente per le carte normali. */
  matching?: { variant: 'meaning' | 'pinyin'; lemmaIds: string[] };
}

/** Dati letti dall'archivio per costruire la coda. */
export interface StudyData {
  /** Solo lemmi non archiviati. */
  lemmas: Lemma[];
  states: SrsState[];
  /** Risposte delle ultime 24 ore e le ultime 200 (servono per gli errori recenti e il tempo medio). */
  reviews: ReviewRecord[];
  /** Lemmi con almeno una frase che contiene davvero la parola (per la frase con lacuna). */
  clozeLemmaIds: ReadonlySet<string>;
  /** Lemmi con un audio personale. */
  audioLemmaIds: ReadonlySet<string>;
  /** Vero se il dispositivo ha una voce cinese da usare per l'ascolto dove manca un audio importato. */
  syntheticVoice?: boolean;
  /** Lemmi con una registrazione distribuita con l'app: si ascoltano anche se la voce del dispositivo manca. */
  recordedLemmaIds?: ReadonlySet<string>;
  /** Tutti i lemmi, quando `lemmas` è ristretto da un filtro: serve per riconoscere le parole confuse. */
  archive?: Lemma[];
  /** Tutti gli stati, quando `states` è ristretto da un filtro: il limite di parole nuove vale per l'intera giornata. */
  allStates?: SrsState[];
  /** Coppie collegate da una relazione di somiglianza salvata dall'utente. */
  similarPairs?: SimilarPair[];
}

export interface QueueOptions {
  now: Date;
  newPerDay: number;
  /** Tetto dei ripassi del giorno; assente o 0 = nessun limite. Le parole nuove hanno il loro limite. */
  reviewsPerDay?: number;
  sessionMinutes: number;
  /** Modalità attive. */
  enabled: readonly Competency[];
  /** Se falso non entrano nuovi lemmi (per esempio ripasso di sole scadenze). */
  includeNew?: boolean;
  /** I nuovi lemmi partono da questa categoria. */
  categoryId?: string | null;
}

export const DAY_MS = 86_400_000;
/**
 * Parole già studiate che ogni giorno cominciano l'ascolto con la voce sintetica: poche, così accendere
 * l'ascolto non riversa in coda centinaia di carte. Nelle sessioni di solo ascolto se ne accettano di più.
 */
export const LISTENING_INTRO_PER_DAY = 5;
export const LISTENING_INTRO_FOCUSED = 20;
/** Stabilità (giorni) sotto la quale uno stato è considerato fragile. */
export const FRAGILE_STABILITY_DAYS = 2;
export const ERROR_WINDOW_MS = DAY_MS;
/** Quota massima di una modalità nella sessione, finché le modalità disponibili lo permettono. */
export const MAX_COMPETENCY_SHARE = 0.4;
export const DEFAULT_RESPONSE_MS = 15_000;
/** Tempo per leggere la risposta e dare il voto, oltre al tempo di risposta misurato. */
export const RATING_OVERHEAD_MS = 4_000;

export interface SessionPlan {
  items: QueueItem[];
  /** Ripassi scaduti per competenza (tutti, non solo quelli che entrano nella sessione). */
  dueByCompetency: Record<Competency, number>;
  dueTotal: number;
  /** Lemmi nuovi che si potrebbero introdurre oggi (limite giornaliero residuo, nei limiti dell'archivio). */
  newAvailable: number;
  introducedToday: number;
  /** Ripassi scaduti lasciati ai prossimi giorni dal limite giornaliero. */
  heldBack: number;
  /** Quanti elementi della sessione provengono da ogni gruppo. */
  plannedByBucket: Record<Bucket, number>;
  /** Lemmi distinti della sessione con un errore recente non ancora corretto. */
  errorLemmas: number;
  estimatedMinutes: number;
  maxItems: number;
  avgResponseMs: number;
  /** Quota massima per modalità effettivamente applicata (0.4 salvo archivio molto sbilanciato). */
  appliedShare: number;
}

export function startOfLocalDay(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Tempo medio di risposta (ogni risposta limitata a 60 s per ignorare le pause); predefinito con pochi dati. */
export function averageResponseMs(reviews: readonly ReviewRecord[]): number {
  const recent = [...reviews]
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))
    .slice(0, 100);
  if (recent.length < 5) return DEFAULT_RESPONSE_MS;
  const sum = recent.reduce((s, r) => s + Math.min(60_000, Math.max(0, r.responseMs)), 0);
  return Math.min(60_000, Math.max(3_000, sum / recent.length));
}

/** Numero massimo di elementi: se si risponde piano la coda si accorcia. */
export function maxItemsFor(sessionMinutes: number, avgMs: number): number {
  return Math.max(
    1,
    Math.floor((sessionMinutes * 60_000) / (avgMs + RATING_OVERHEAD_MS)),
  );
}

const isWritable = (s: string) =>
  s.length > 0 && charsToWrite(s).length === [...s].length;

const COMP_INDEX = new Map(COMPETENCIES.map((c, i) => [c, i]));

/** Modalità in cui si può proporre il lemma. */
export function isEligible(
  lemma: Lemma,
  competency: Competency,
  data: Pick<
    StudyData,
    'clozeLemmaIds' | 'audioLemmaIds' | 'syntheticVoice' | 'recordedLemmaIds'
  >,
  opts: Pick<QueueOptions, 'enabled'>,
): boolean {
  if (!opts.enabled.includes(competency)) return false;
  if (competency === 'cloze') return data.clozeLemmaIds.has(lemma.id);
  // Scrittura: solo lemmi fatti tutti di caratteri cinesi (i dati dei tratti esistono solo per quelli).
  if (competency === 'writing' || competency === 'production')
    return isWritable(lemma.simplified);
  // Ascolto: l'audio importato ha la precedenza; senza, la registrazione dell'app o la voce del dispositivo (se c'è).
  if (competency === 'listening')
    return (
      data.audioLemmaIds.has(lemma.id) ||
      data.recordedLemmaIds?.has(lemma.id) === true ||
      data.syntheticVoice === true
    );
  return true;
}

interface Candidate extends QueueItem {
  /** Chiave di ordinamento dentro il gruppo (più piccola = prima). */
  sort: number;
  sort2: number;
}

/** Risposte del giorno su parole già incontrate prima: le prime volte contano nel limite delle parole nuove. */
function reviewedOn(
  data: StudyData,
  firstSeen: ReadonlyMap<string, number>,
  dayStart: number,
): number {
  return data.reviews.filter(
    (r) =>
      new Date(r.answeredAt).getTime() >= dayStart &&
      (firstSeen.get(r.lemmaId) ?? 0) < dayStart,
  ).length;
}

/** Quanti elementi entrano al massimo se nessuna modalità supera `share` della sessione. */
function feasibleLength(pools: number[], target: number, share: number): number {
  for (let len = target; len > 0; len--) {
    const cap = Math.floor(share * len + 1e-9);
    const room = pools.reduce((s, p) => s + Math.min(p, cap), 0);
    if (room >= len) return len;
  }
  return 0;
}

/**
 * Costruisce la sessione. Ordine dei gruppi: ripassi scaduti, errori recenti, debolezze (stati fragili e
 * modalità poco esercitate), nuovi lemmi. Dentro la sessione: mai lo stesso lemma due volte di seguito,
 * modalità alternate, nessuna modalità oltre il 40% (se le modalità disponibili lo permettono).
 */
export function buildSessionPlan(data: StudyData, opts: QueueOptions): SessionPlan {
  const nowMs = opts.now.getTime();
  const dayStart = startOfLocalDay(opts.now).getTime();
  const lemmaById = new Map(data.lemmas.map((l) => [l.id, l]));

  // Stati per lemma
  const statesByLemma = new Map<string, Map<Competency, SrsState>>();
  for (const s of data.states) {
    if (!lemmaById.has(s.lemmaId)) continue;
    let m = statesByLemma.get(s.lemmaId);
    if (!m) statesByLemma.set(s.lemmaId, (m = new Map()));
    m.set(s.competency, s);
  }

  // Lemmi introdotti oggi: la loro prima risposta è di oggi.
  const introducedAt = new Map<string, number>();
  for (const [lemmaId, m] of statesByLemma) {
    let first = Infinity;
    for (const s of m.values()) first = Math.min(first, new Date(s.createdAt).getTime());
    introducedAt.set(lemmaId, first);
  }
  // Il conto del giorno guarda tutto l'archivio: cambiare filtro non fa ripartire il limite.
  const archiveIds = new Set((data.archive ?? data.lemmas).map((l) => l.id));
  const firstSeen = new Map<string, number>();
  for (const s of data.allStates ?? data.states) {
    if (!archiveIds.has(s.lemmaId)) continue;
    const at = new Date(s.createdAt).getTime();
    firstSeen.set(s.lemmaId, Math.min(at, firstSeen.get(s.lemmaId) ?? Infinity));
  }
  const introducedToday = [...firstSeen.values()].filter((at) => at >= dayStart).length;

  // Errori recenti non ancora corretti: l'ultima risposta della coppia (nelle ultime 24 ore) è Again.
  const latest = new Map<string, ReviewRecord>();
  for (const r of data.reviews) {
    if (nowMs - new Date(r.answeredAt).getTime() > ERROR_WINDOW_MS) continue;
    const key = `${r.lemmaId}|${r.competency}`;
    const cur = latest.get(key);
    if (!cur || r.answeredAt > cur.answeredAt) latest.set(key, r);
  }
  const errorAt = new Map<string, number>();
  for (const [key, r] of latest) {
    if (r.rating === 1) errorAt.set(key, new Date(r.answeredAt).getTime());
  }

  const dueByCompetency = Object.fromEntries(COMPETENCIES.map((c) => [c, 0])) as Record<
    Competency,
    number
  >;
  const buckets: Record<Bucket, Candidate[]> = { due: [], error: [], weak: [], new: [] };
  /** Prime volte dell'ascolto con la voce sintetica: entrano poche al giorno (vedi sotto). */
  const spokenIntro: Candidate[] = [];
  const soonMs = nowMs + DAY_MS;

  for (const [lemmaId, m] of statesByLemma) {
    const lemma = lemmaById.get(lemmaId)!;
    for (const s of m.values()) {
      if (!isEligible(lemma, s.competency, data, opts)) continue;
      const dueMs = new Date(s.due).getTime();
      const key = `${lemmaId}|${s.competency}`;
      const ci = COMP_INDEX.get(s.competency)!;
      if (dueMs <= nowMs) {
        dueByCompetency[s.competency]++;
        buckets.due.push({
          lemmaId,
          competency: s.competency,
          bucket: 'due',
          sort: dueMs,
          sort2: ci,
        });
      } else if (errorAt.has(key)) {
        buckets.error.push({
          lemmaId,
          competency: s.competency,
          bucket: 'error',
          sort: -errorAt.get(key)!,
          sort2: ci,
        });
      } else if (s.stability < FRAGILE_STABILITY_DAYS && dueMs <= soonMs) {
        buckets.weak.push({
          lemmaId,
          competency: s.competency,
          bucket: 'weak',
          sort: s.stability,
          sort2: ci,
        });
      }
    }
    // Modalità poco esercitate: il lemma è già introdotto ma questa modalità non ha ancora uno stato.
    // Si propongono dal giorno dopo l'introduzione: un lemma appena visto non riempie la sessione di oggi.
    if (introducedAt.get(lemmaId)! >= dayStart) continue;
    for (const competency of COMPETENCIES) {
      if (m.has(competency) || !isEligible(lemma, competency, data, opts)) continue;
      const spoken = competency === 'listening' && !data.audioLemmaIds.has(lemmaId);
      (spoken ? spokenIntro : buckets.weak).push({
        lemmaId,
        competency,
        bucket: 'weak',
        // Dopo gli stati fragili (stabilità < 2): le modalità mai provate, dal lemma introdotto da più tempo.
        sort: FRAGILE_STABILITY_DAYS + introducedAt.get(lemmaId)! / 1e15,
        sort2: COMP_INDEX.get(competency)!,
      });
    }
  }

  const avgResponseMs = averageResponseMs(data.reviews);
  const maxItems = maxItemsFor(opts.sessionMinutes, avgResponseMs);

  // Ascolto con la voce sintetica: solo nei posti che le scadute lasciano liberi e poche parole al giorno.
  const spokenToday = data.states.filter(
    (s) =>
      s.competency === 'listening' &&
      !data.audioLemmaIds.has(s.lemmaId) &&
      new Date(s.createdAt).getTime() >= dayStart,
  ).length;
  const focused = opts.enabled.length === 1;
  const spokenLimit = focused ? LISTENING_INTRO_FOCUSED : LISTENING_INTRO_PER_DAY;
  const spokenRoom = Math.min(
    Math.max(0, spokenLimit - spokenToday),
    Math.max(0, maxItems - buckets.due.length),
  );
  buckets.weak.push(
    ...spokenIntro
      .sort((a, b) => a.sort - b.sort || a.lemmaId.localeCompare(b.lemmaId))
      .slice(0, spokenRoom),
  );

  // Nuovi lemmi: senza alcuno stato, nel limite giornaliero.
  const newLeft = Math.max(0, opts.newPerDay - introducedToday);
  const intro = (lemma: Lemma): Competency | null =>
    // Una parola mai vista non si incontra per la prima volta solo ascoltandola.
    COMPETENCIES.find((c) =>
      isEligible(
        lemma,
        c,
        { ...data, syntheticVoice: false, recordedLemmaIds: undefined },
        opts,
      ),
    ) ?? null;
  const newPool: { lemma: Lemma; competency: Competency }[] = [];
  for (const lemma of data.lemmas) {
    if (statesByLemma.has(lemma.id)) continue;
    const competency = intro(lemma);
    if (competency) newPool.push({ lemma, competency });
  }
  newPool.sort((a, b) => {
    const ca = opts.categoryId && a.lemma.categoryId === opts.categoryId ? 0 : 1;
    const cb = opts.categoryId && b.lemma.categoryId === opts.categoryId ? 0 : 1;
    return (
      ca - cb ||
      (a.lemma.hskLevel ?? 99) - (b.lemma.hskLevel ?? 99) ||
      a.lemma.createdAt.localeCompare(b.lemma.createdAt) ||
      a.lemma.id.localeCompare(b.lemma.id)
    );
  });
  const newAvailable = opts.includeNew === false ? 0 : Math.min(newLeft, newPool.length);
  newPool.slice(0, newAvailable).forEach(({ lemma, competency }, i) => {
    buckets.new.push({ lemmaId: lemma.id, competency, bucket: 'new', sort: i, sort2: 0 });
  });

  const order = (a: Candidate, b: Candidate) =>
    a.sort - b.sort || a.sort2 - b.sort2 || a.lemmaId.localeCompare(b.lemmaId);
  // Tetto del giorno: vale per i ripassi (scaduti, errori, fragili), nello stesso ordine di priorità.
  const reviewCards = BUCKET_ORDER.filter((b) => b !== 'new').flatMap((b) =>
    buckets[b].sort(order),
  );
  const reviewsLeft = opts.reviewsPerDay
    ? Math.max(0, opts.reviewsPerDay - reviewedOn(data, firstSeen, dayStart))
    : Infinity;
  const allowed = reviewCards.slice(0, reviewsLeft);
  const heldBack = buckets.due.length - allowed.filter((c) => c.bucket === 'due').length;
  const ordered: Candidate[] = [...allowed, ...buckets.new.sort(order)];

  const { items, appliedShare } = arrange(ordered, maxItems, similarityOf(data));

  const plannedByBucket: Record<Bucket, number> = { due: 0, error: 0, weak: 0, new: 0 };
  const errorLemmaIds = new Set<string>();
  for (const it of items) {
    plannedByBucket[it.bucket]++;
    if (errorAt.has(`${it.lemmaId}|${it.competency}`)) errorLemmaIds.add(it.lemmaId);
  }

  return {
    items,
    dueByCompetency,
    dueTotal: buckets.due.length,
    newAvailable,
    introducedToday,
    heldBack,
    plannedByBucket,
    errorLemmas: errorLemmaIds.size,
    estimatedMinutes: items.length
      ? Math.max(
          1,
          Math.ceil((items.length * (avgResponseMs + RATING_OVERHEAD_MS)) / 60_000),
        )
      : 0,
    maxItems,
    avgResponseMs,
    appliedShare,
  };
}

export interface ExtraPlan {
  items: QueueItem[];
  /** Carte non in scadenza che si potrebbero ripassare (prima del limite). */
  available: number;
  /** Ripassi extra ancora possibili oggi. */
  remainingToday: number;
}

/**
 * Ripasso infinito (fase 6): solo carte con uno stato e **non** in scadenza (quelle scadute restano del
 * ripasso regolare). Stesso ordine lessicografico: errori recenti non corretti, poi stati fragili, poi le
 * altre, dalla scadenza più vicina. Nessun lemma nuovo. Limite: il residuo giornaliero e la durata.
 */
export function buildExtraQueue(
  data: StudyData,
  opts: Pick<QueueOptions, 'now' | 'sessionMinutes' | 'enabled'>,
  extraLeftToday: number,
): ExtraPlan {
  const nowMs = opts.now.getTime();
  const lemmaById = new Map(data.lemmas.map((l) => [l.id, l]));
  const latest = new Map<string, ReviewRecord>();
  for (const r of data.reviews) {
    if (nowMs - new Date(r.answeredAt).getTime() > ERROR_WINDOW_MS) continue;
    const key = `${r.lemmaId}|${r.competency}`;
    const cur = latest.get(key);
    if (!cur || r.answeredAt > cur.answeredAt) latest.set(key, r);
  }
  const groups: Candidate[][] = [[], [], []];
  const full: QueueOptions = { ...opts, newPerDay: 0 };
  for (const s of data.states) {
    const lemma = lemmaById.get(s.lemmaId);
    if (!lemma || !isEligible(lemma, s.competency, data, full)) continue;
    const dueMs = new Date(s.due).getTime();
    if (dueMs <= nowMs) continue;
    const ci = COMP_INDEX.get(s.competency)!;
    const base = { lemmaId: s.lemmaId, competency: s.competency, sort2: ci };
    if (latest.get(`${s.lemmaId}|${s.competency}`)?.rating === 1)
      groups[0].push({ ...base, bucket: 'error', sort: dueMs });
    else if (s.stability < FRAGILE_STABILITY_DAYS)
      groups[1].push({ ...base, bucket: 'weak', sort: s.stability });
    else groups[2].push({ ...base, bucket: 'weak', sort: dueMs });
  }
  const order = (a: Candidate, b: Candidate) =>
    a.sort - b.sort || a.sort2 - b.sort2 || a.lemmaId.localeCompare(b.lemmaId);
  const ordered = groups.flatMap((g) => g.sort(order));
  const remainingToday = Math.max(0, extraLeftToday);
  const max = Math.min(
    remainingToday,
    maxItemsFor(opts.sessionMinutes, averageResponseMs(data.reviews)),
  );
  const { items } = arrange(ordered, max, similarityOf(data));
  return { items, available: ordered.length, remainingToday };
}

/** Parole simili dell'archivio, comprese le coppie confuse di recente. */
export function similarityOf(data: StudyData): Similarity {
  const confused = data.reviews.flatMap((r): SimilarPair[] =>
    r.confusedWith ? [[r.lemmaId, r.confusedWith]] : [],
  );
  return buildSimilarity(data.archive ?? data.lemmas, [
    ...(data.similarPairs ?? []),
    ...confused,
  ]);
}

/**
 * Distanzia le carte simili di una coda (almeno `SIMILAR_GAP` carte in mezzo, o il massimo possibile),
 * tenendo alternate le modalità. Un giro di accoppiamento conta con tutte le sue parole.
 */
export function spaceSimilar(
  items: readonly QueueItem[],
  similarity: Similarity,
): QueueItem[] {
  return spaceOut(items, (it) => {
    const ids = it.matching?.lemmaIds ?? [it.lemmaId];
    const similar = new Set(ids.flatMap((id) => similarity.keysOf(id)));
    return [
      { key: `lane:${it.matching ? 'matching' : it.competency}`, distance: 2, weight: 3 },
      // La stessa parola di seguito è il caso peggiore: due pesi.
      ...ids.map((id) => ({ key: `lemma:${id}`, distance: SIMILAR_GAP + 1, weight: 20 })),
      ...[...similar].map((key) => ({ key, distance: SIMILAR_GAP + 1, weight: 10 })),
    ];
  });
}

/**
 * Sceglie e dispone gli elementi. La scelta segue la priorità dei gruppi (con la quota per modalità);
 * l'ordine dentro la sessione alterna le modalità e non ripete il lemma, restando fedele alla priorità.
 */
function arrange(
  ordered: Candidate[],
  maxItems: number,
  similarity: Similarity,
): { items: QueueItem[]; appliedShare: number } {
  const target = Math.min(maxItems, ordered.length);
  if (!target) return { items: [], appliedShare: MAX_COMPETENCY_SHARE };

  const pools = new Map<Competency, number>();
  for (const c of ordered) pools.set(c.competency, (pools.get(c.competency) ?? 0) + 1);

  // La regola del 40% vale solo con almeno tre modalità; se l'archivio è troppo sbilanciato la quota sale.
  let share = pools.size >= 3 ? MAX_COMPETENCY_SHARE : 1;
  let length = feasibleLength([...pools.values()], target, share);
  while (share < 1 && length < Math.ceil(target * 0.6)) {
    share = Math.min(1, Math.round((share + 0.1) * 10) / 10);
    length = feasibleLength([...pools.values()], target, share);
  }
  const cap = Math.floor(share * length + 1e-9);

  // 1) Scelta: in ordine di priorità, finché ogni modalità resta sotto la quota.
  const taken = new Map<Competency, number>();
  const selected: { c: Candidate; rank: number }[] = [];
  for (let rank = 0; rank < ordered.length && selected.length < length; rank++) {
    const c = ordered[rank];
    const n = taken.get(c.competency) ?? 0;
    if (n >= cap) continue;
    taken.set(c.competency, n + 1);
    selected.push({ c, rank });
  }

  // 2) Ordine: si alternano le modalità partendo da quella con più elementi rimasti (così non restano
  //    code ripetute in fondo); dentro ogni modalità resta l'ordine di priorità; mai lo stesso lemma di seguito.
  const lanes = new Map<Competency, { c: Candidate; rank: number }[]>();
  for (const x of selected) {
    const lane = lanes.get(x.c.competency);
    if (lane) lane.push(x);
    else lanes.set(x.c.competency, [x]);
  }
  const out: QueueItem[] = [];
  let lastLemma: string | null = null;
  let lastComp: Competency | null = null;
  for (let left = selected.length; left > 0; left--) {
    const open = [...lanes.entries()].filter(([, lane]) => lane.length);
    // Prima le modalità diverse dall'ultima, poi (se non c'è altro) anche la stessa.
    const order = (list: typeof open) =>
      list.sort((a, b) => b[1].length - a[1].length || a[1][0].rank - b[1][0].rank);
    const others = order(open.filter(([comp]) => comp !== lastComp));
    const tryLanes = [...others, ...order(open.filter(([comp]) => comp === lastComp))];
    let chosen: { c: Candidate; rank: number } | undefined;
    for (const strict of [true, false]) {
      for (const [, lane] of tryLanes) {
        const i = lane.findIndex((x) => !strict || x.c.lemmaId !== lastLemma);
        if (i >= 0) {
          [chosen] = lane.splice(i, 1);
          break;
        }
      }
      if (chosen) break;
    }
    if (!chosen) break;
    out.push({
      lemmaId: chosen.c.lemmaId,
      competency: chosen.c.competency,
      bucket: chosen.c.bucket,
    });
    lastLemma = chosen.c.lemmaId;
    lastComp = chosen.c.competency;
  }
  // 3) Parole simili lontane tra loro: cambia solo l'ordine.
  return { items: spaceSimilar(out, similarity), appliedShare: share };
}
