// Parole confuse: quale parola è stata scritta (o indicata) al posto di quella giusta, e le coppie più frequenti.
import type { Lemma, ReviewRecord } from './model';
import { normalizeAnswer } from './production';

/** Id della parola dell'archivio scritta al posto di quella attesa; null se la risposta non è un'altra parola. */
export function writtenLemmaId(
  answer: string,
  targetId: string,
  lemmas: readonly Lemma[],
): string | null {
  const written = normalizeAnswer(answer);
  if (!written || !/\p{Script=Han}/u.test(written)) return null;
  return (
    lemmas.find(
      (l) =>
        l.id !== targetId && !l.archived && normalizeAnswer(l.simplified) === written,
    )?.id ?? null
  );
}

type Answer = Pick<
  ReviewRecord,
  'lemmaId' | 'answeredAt' | 'confusedWith' | 'production' | 'rating'
>;

export interface ConfusionPair {
  /** I due lemmi, in ordine fisso: scrivere A per B o B per A è la stessa confusione. */
  a: string;
  b: string;
  count: number;
  lastAt: string;
}

/** Lemma confuso in una risposta. Per quelle di prima, si ricava dalla risposta scritta salvata. */
export function confusionOf(
  r: Answer,
  byChars: ReadonlyMap<string, string>,
): string | null {
  if (r.confusedWith) return r.confusedWith;
  const p = r.production;
  if (r.rating !== 1 || (p?.reason !== 'otherWord' && p?.reason !== 'homophone'))
    return null;
  const id = byChars.get(normalizeAnswer(p.answer));
  return id && id !== r.lemmaId ? id : null;
}

/** Caratteri normalizzati → id del lemma (il primo, se due schede hanno gli stessi caratteri). */
export function charsIndex(lemmas: readonly Lemma[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const l of lemmas) {
    const key = normalizeAnswer(l.simplified);
    if (!out.has(key)) out.set(key, l.id);
  }
  return out;
}

/** Coppie confuse, dalla più frequente; a parità la più recente. */
export function confusionPairs(
  reviews: readonly Answer[],
  lemmas: readonly Lemma[],
): ConfusionPair[] {
  const byChars = charsIndex(lemmas);
  const known = new Set(lemmas.map((l) => l.id));
  const pairs = new Map<string, ConfusionPair>();
  for (const r of reviews) {
    const other = confusionOf(r, byChars);
    if (!other || !known.has(other) || !known.has(r.lemmaId)) continue;
    const [a, b] = [r.lemmaId, other].sort();
    const key = `${a}|${b}`;
    const p = pairs.get(key) ?? { a, b, count: 0, lastAt: '' };
    p.count += 1;
    if (r.answeredAt > p.lastAt) p.lastAt = r.answeredAt;
    pairs.set(key, p);
  }
  return [...pairs.values()].sort(
    (x, y) => y.count - x.count || y.lastAt.localeCompare(x.lastAt),
  );
}
