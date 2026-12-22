// Sessione lasciata a metà per andare in Interactive: si riprende dalla stessa carta, nella stessa scheda del browser.
import type { Lemma, StudySession } from '../../core/model';
import type { QueueItem } from '../../core/studyQueue';
import { hereUrl } from '../bridge/here';

const KEY = 'hanzi.sessione';
const MAX_AGE_MS = 6 * 3_600_000;

export interface SessionPoint {
  session: StudySession;
  /** Carte che restano, dalla corrente. */
  queue: QueueItem[];
  /** Risposte già date in questa sessione. */
  stats: { seen: number; correct: number; ms: number; extra: number };
  reviewed: string[];
  at: number;
}

/** Salva le carte che restano e restituisce l'indirizzo che le riprende. */
export function saveSessionPoint(point: Omit<SessionPoint, 'at'>): string {
  try {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ ...point, at: Date.now() } satisfies SessionPoint),
    );
    return hereUrl({ riprendi: '1' });
  } catch {
    return hereUrl(); // senza memoria la coda si ricostruisce: le risposte date sono salve
  }
}

/** Il punto salvato, una volta sola. Le parole archiviate nel frattempo non tornano. */
export function takeSessionPoint(lemmas: readonly Lemma[]): SessionPoint | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const point = raw ? (JSON.parse(raw) as SessionPoint) : null;
    if (!point || Date.now() - point.at > MAX_AGE_MS) return null;
    const known = new Set(lemmas.map((l) => l.id));
    const queue = point.queue.filter((q) =>
      q.matching
        ? q.matching.lemmaIds.every((id) => known.has(id))
        : known.has(q.lemmaId),
    );
    return queue.length ? { ...point, queue } : null;
  } catch {
    return null;
  }
}
