// Selezione multipla del catalogo: un insieme di id scelti, con le azioni per cambiarlo.
import { useState } from 'react';

/** Un insieme di id scelti, con le azioni per cambiarlo. */
export function useSelection() {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => {
    const next = new Set(ids);
    if (!next.delete(id)) next.add(id);
    setIds(next);
  };
  return { ids, toggle, clear: () => setIds(new Set()) };
}
