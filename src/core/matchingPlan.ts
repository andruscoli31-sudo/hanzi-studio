// Inserisce i giri di accoppiamento nella coda del ripasso: quanti dipendono dalle parole ferme da più tempo.
import type { Competency, Lemma, SrsState } from './model';
import type { Bucket, QueueItem } from './studyQueue';
import { MATCHING_PAIRS, matchingCompetency } from './matching';
import type { MatchingVariant } from './matching';

/** Una parola è «ferma» se non la ripassi da così tanti giorni, in riconoscimento o in pinyin. */
export const STALE_DAYS = 14;
/** Massimo della sessione occupato dagli accoppiamenti. */
export const MAX_MATCHING_SHARE = 1 / 3;

export interface MatchingItem extends QueueItem {
  matching: { variant: MatchingVariant; lemmaIds: string[] };
}

/** Parole ferme (più vecchie per prime) con almeno uno stato in riconoscimento o pinyin. */
export function staleLemmaIds(
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
  now: Date,
): string[] {
  const cutoff = now.getTime() - STALE_DAYS * 86_400_000;
  const last = new Map<string, number>();
  for (const s of states) {
    if (s.competency !== 'recognition' && s.competency !== 'pinyin') continue;
    const t = s.lastReview ? Date.parse(s.lastReview) : 0;
    last.set(s.lemmaId, Math.max(last.get(s.lemmaId) ?? 0, t));
  }
  const live = new Set(lemmas.map((l) => l.id));
  return [...last.entries()]
    .filter(([id, t]) => live.has(id) && t < cutoff)
    .sort((a, b) => a[1] - b[1])
    .map(([id]) => id);
}

/**
 * Sceglie quanti giri inserire e li distribuisce nella coda: uno ogni sei parole ferme,
 * massimo un terzo della sessione, mai due di fila. Le parole dei giri tolgono le loro carte
 * singole della stessa competenza, così nessuna parola compare due volte.
 */
export function planMatchingRounds(
  items: readonly QueueItem[],
  stale: readonly string[],
): QueueItem[] {
  const maxRounds = Math.min(
    Math.floor(stale.length / MATCHING_PAIRS),
    Math.floor(items.length * MAX_MATCHING_SHARE),
  );
  if (maxRounds <= 0) return [...items];

  const used = new Set<string>();
  const rounds: MatchingItem[] = [];
  for (let r = 0; r < maxRounds; r++) {
    const variant: MatchingVariant = r % 2 === 0 ? 'meaning' : 'pinyin';
    const ids = stale.filter((id) => !used.has(id)).slice(0, MATCHING_PAIRS);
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
    (it) => !(roundIds.has(it.lemmaId) && isMatchingCompetency(it.competency)),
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

function isMatchingCompetency(c: Competency): boolean {
  return c === 'recognition' || c === 'pinyin';
}
