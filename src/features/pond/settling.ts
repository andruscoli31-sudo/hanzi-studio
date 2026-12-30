// Apertura del piano del giorno e accredito delle monete: un solo punto per l'app, con l'avviso di ciò che è appena successo.
import type { DataServices } from '../../data';
import type { Settled } from '../../data/pond';
import { goalInput } from './planGoals';

type Listener = (s: Settled) => void;
const listeners = new Set<Listener>();
/** Successo mentre nessuna schermata poteva festeggiarlo: aspetta la prossima. */
let waiting: Settled | null = null;

export const isEmptySettled = (s: Settled): boolean =>
  !s.goals.length && !s.moves.length && !s.forms.length;

export const addSettled = (a: Settled | null, b: Settled): Settled =>
  a
    ? {
        goals: [...a.goals, ...b.goals],
        moves: [...a.moves, ...b.moves],
        forms: [...a.forms, ...b.forms],
      }
    : b;

/** Chi vuole festeggiare (la carpa che salta, le monete) si mette in ascolto qui e riceve anche ciò che lo aspettava. */
export function onSettled(listener: Listener): () => void {
  listeners.add(listener);
  if (waiting) {
    const held = waiting;
    waiting = null;
    listener(held);
  }
  return () => listeners.delete(listener);
}

/** Crea il piano di oggi, se manca. */
export async function openDailyGoals(
  services: Pick<DataServices, 'repo' | 'catalog'>,
): Promise<void> {
  if (await services.repo.pond.goals()) return;
  // Prima le parole aggiunte da sole all'apertura: contano tra quelle nuove da proporre.
  await services.repo.autoAddHskWords();
  await services.repo.pond.openGoals((facts) => goalInput(services, facts));
}

export async function settlePond({ repo }: Pick<DataServices, 'repo'>): Promise<Settled> {
  const settled = await repo.pond.settle();
  if (!isEmptySettled(settled)) {
    if (listeners.size) listeners.forEach((l) => l(settled));
    else waiting = addSettled(waiting, settled);
  }
  return settled;
}
