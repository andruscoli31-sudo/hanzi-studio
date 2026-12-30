// Apertura del piano del giorno e accredito delle monete: un solo punto per l'app, con l'avviso di ciò che è appena successo.
import type { DataServices } from '../../data';
import type { Settled } from '../../data/pond';
import { goalInput } from './planGoals';

type Listener = (s: Settled) => void;
const listeners = new Set<Listener>();

/** Chi vuole festeggiare (la carpa che salta, le monete) si mette in ascolto qui. */
export function onSettled(listener: Listener): () => void {
  listeners.add(listener);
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
  if (settled.goals.length || settled.moves.length || settled.forms.length)
    listeners.forEach((l) => l(settled));
  return settled;
}
