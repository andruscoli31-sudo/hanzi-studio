// Giri di accoppiamento nel ripasso: circa il 15% dei passaggi, con una miscela di parole nuove, vecchie e difficili.
import type { Lemma, SrsState } from './model';
import type { Bucket, QueueItem } from './studyQueue';
import { MATCHING_PAIRS, matchingCompetency } from './matching';
import type { MatchingVariant } from './matching';

/** Quota dei passaggi della sessione che sono accoppiamenti. */
export const MATCHING_SHARE = 0.15;

export interface MatchingItem extends QueueItem {
  matching: { variant: MatchingVariant; lemmaIds: string[] };
}

export type PoolKind = 'new' | 'old' | 'hard';

export interface PoolWord {
  lemmaId: string;
  kind: PoolKind;
}

const MEANING_OR_PINYIN = (s: SrsState) =>
  s.competency === 'recognition' || s.competency === 'pinyin';

/**
 * Parole candidate, in tre gruppi: nuove (mai ripassate in riconoscimento o pinyin), vecchie (ripassate
 * da più tempo) e difficili (con errori o stabilità bassa). Ogni gruppo è ordinato dal più «urgente».
 * Una parola mai vista in nessuna modalità entra solo se è tra quelle che la sessione introduce già
 * (`introducing`): un giro non supera mai il limite giornaliero di parole nuove.
 */
export function matchingPool(
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
  introducing: ReadonlySet<string>,
): { new: PoolWord[]; old: PoolWord[]; hard: PoolWord[] } {
  const byLemma = new Map<string, SrsState[]>();
  const met = new Set(states.map((s) => s.lemmaId));
  for (const s of states) {
    if (!MEANING_OR_PINYIN(s)) continue;
    byLemma.set(s.lemmaId, [...(byLemma.get(s.lemmaId) ?? []), s]);
  }
  const fresh: PoolWord[] = [];
  const seen: { id: string; last: number }[] = [];
  const hard: { id: string; lapses: number; stability: number }[] = [];
  for (const l of lemmas) {
    if (l.archived) continue;
    const own = byLemma.get(l.id);
    if (!own?.length) {
      if (met.has(l.id) || introducing.has(l.id))
        fresh.push({ lemmaId: l.id, kind: 'new' });
      continue;
    }
    const last = Math.max(
      ...own.map((s) => (s.lastReview ? Date.parse(s.lastReview) : 0)),
    );
    seen.push({ id: l.id, last });
    const lapses = Math.max(...own.map((s) => s.lapses));
    const stability = Math.min(...own.map((s) => s.stability));
    if (lapses > 0 || stability < 3) hard.push({ id: l.id, lapses, stability });
  }
  return {
    new: fresh,
    old: seen
      .sort((a, b) => a.last - b.last)
      .map((x) => ({ lemmaId: x.id, kind: 'old' as const })),
    hard: hard
      .sort((a, b) => b.lapses - a.lapses || a.stability - b.stability)
      .map((x) => ({ lemmaId: x.id, kind: 'hard' as const })),
  };
}

/** Sei parole a rotazione dai tre gruppi: un mix di nuove, vecchie e difficili. */
function mixWords(
  pool: { new: PoolWord[]; old: PoolWord[]; hard: PoolWord[] },
  used: Set<string>,
  similar: (a: string, b: string) => boolean,
): string[] {
  const queues = [pool.new, pool.old, pool.hard].map((q) =>
    q.filter((w) => !used.has(w.lemmaId)),
  );
  const picked: string[] = [];
  let guard = 0;
  while (
    picked.length < MATCHING_PAIRS &&
    queues.some((q) => q.length) &&
    guard++ < 100
  ) {
    for (const q of queues) {
      if (picked.length >= MATCHING_PAIRS) break;
      // Due parole simili nello stesso giro diventerebbero un esercizio di confronto: si passa alla prossima.
      const i = q.findIndex((w) => !picked.some((id) => similar(id, w.lemmaId)));
      if (i < 0) {
        q.length = 0;
        continue;
      }
      picked.push(q.splice(i, 1)[0].lemmaId);
    }
  }
  return picked;
}

/** Una coda di soli giri, senza carte singole: parole già incontrate, prima significato e poi pinyin. */
export function matchingRounds(
  count: number,
  poolFor: (variant: MatchingVariant) => ReturnType<typeof matchingPool>,
  similar: (a: string, b: string) => boolean = (a, b) => a === b,
): MatchingItem[] {
  const used = { meaning: new Set<string>(), pinyin: new Set<string>() };
  const rounds: MatchingItem[] = [];
  for (let r = 0; r < count; r++) {
    const variant: MatchingVariant = r % 2 === 0 ? 'meaning' : 'pinyin';
    // La stessa parola può tornare nell'altra variante: con poche parole i giri si possono fare lo stesso.
    let ids = mixWords(poolFor(variant), used[variant], similar);
    if (ids.length < 2) ids = mixWords(poolFor(variant), new Set(), similar);
    if (ids.length < 2) break;
    ids.forEach((id) => used[variant].add(id));
    rounds.push({
      lemmaId: ids[0],
      competency: matchingCompetency(variant),
      bucket: 'due',
      matching: { variant, lemmaIds: ids },
    });
  }
  return rounds;
}

/**
 * Inserisce i giri nella coda: circa il 15% dei passaggi (almeno uno se ci sono parole sufficienti),
 * alternando riconoscimento e pinyin, mai due giri di fila. Le parole di un giro tolgono le loro carte
 * singole della stessa competenza, così nessuna parola compare due volte.
 */
export function planMatchingRounds(
  items: readonly QueueItem[],
  poolFor: (variant: MatchingVariant) => {
    new: PoolWord[];
    old: PoolWord[];
    hard: PoolWord[];
  },
  similar: (a: string, b: string) => boolean = (a, b) => a === b,
): QueueItem[] {
  const total = items.length;
  const wanted = Math.min(
    Math.max(1, Math.round(total * MATCHING_SHARE)),
    Math.floor(total / 3),
  );
  if (wanted <= 0) return [...items];

  const used = new Set<string>();
  const rounds: MatchingItem[] = [];
  for (let r = 0; r < wanted; r++) {
    const variant: MatchingVariant = r % 2 === 0 ? 'meaning' : 'pinyin';
    // Solo parole che hanno il testo di quella variante: altrimenti il giro non si può costruire.
    const ids = mixWords(poolFor(variant), used, similar);
    if (ids.length < 2) break;
    ids.forEach((id) => used.add(id));
    rounds.push({
      lemmaId: ids[0],
      competency: matchingCompetency(variant),
      bucket: 'due' as Bucket,
      matching: { variant, lemmaIds: ids },
    });
  }
  if (!rounds.length) return [...items];

  const roundIds = new Set(rounds.flatMap((r) => r.matching.lemmaIds));
  const rest = items.filter(
    (it) =>
      !(
        roundIds.has(it.lemmaId) &&
        (it.competency === 'recognition' || it.competency === 'pinyin')
      ),
  );
  // Posizioni distribuite, mai due giri di fila.
  const out: QueueItem[] = [];
  const gap = rest.length / (rounds.length + 1);
  let next = 0;
  const pending = [...rounds];
  for (let i = 0; i <= rest.length; i++) {
    while (pending.length && i >= Math.round(gap * (next + 1))) {
      out.push(pending.shift()!);
      next++;
    }
    if (i < rest.length) out.push(rest[i]);
  }
  while (pending.length) out.push(pending.shift()!);
  return out;
}
