// Che cosa resta da completare nell'archivio: bozze, arrivi da Interactive, parole senza livello o senza frase.
import { useBridgeQuery } from '../../app/useBridge';
import { useRepoQuery } from '../../app/DataContext';
import { incompleteLemmas } from '../../core/completion';
import { listDrafts, listWithoutLevel } from '../../core/drafts';
import type { Example } from '../../core/model';
import { DEFAULT_SEARCH } from '../../core/search';

export interface ToComplete {
  drafts: number;
  noLevel: number;
  arrivals: number;
  /** Parole con almeno un campo vuoto, frase compresa: quelle di «Completa con AI». */
  incomplete: number;
}

export function useToComplete(): ToComplete | undefined {
  const { data } = useRepoQuery(async (r) => {
    const [items, examples] = await Promise.all([
      r.search({ ...DEFAULT_SEARCH, archived: 'active' }),
      r.listAllExamples(),
    ]);
    const lemmas = items.map((i) => i.lemma);
    const byLemma = new Map<string, Example[]>();
    for (const e of examples)
      for (const id of e.lemmaIds) {
        const list = byLemma.get(id);
        if (list) list.push(e);
        else byLemma.set(id, [e]);
      }
    return {
      drafts: listDrafts(lemmas).length,
      noLevel: listWithoutLevel(lemmas).length,
      incomplete: incompleteLemmas(lemmas, (id) => byLemma.get(id) ?? []).length,
    };
  }, []);
  const arrivals = useBridgeQuery((b) => b.countPending(), []) ?? 0;
  return data && { ...data, arrivals };
}
