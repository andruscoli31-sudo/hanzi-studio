// Dati della rete di parole per le viste (scheda, pagina ad albero, pannello in sessione): parole attive con i tag, componenti dall'etimologia.
import { useEffect, useState } from 'react';
import { useRepoQuery } from '../../app/DataContext';
import { DEFAULT_SEARCH } from '../../core/search';
import type { ComponentLookup, NetworkItem } from '../../core/relations';
import type { CharComponents } from '../../core/relations';
import {
  etymologyEntry,
  cachedEtymologyIndex,
  loadEtymologyIndex,
} from '../../data/etymologyIndex';
import type { EtymologyIndex } from '../../data/etymologyIndex';

const HAN = /^\p{Script=Han}$/u;

/** Componenti da Make Me a Hanzi: indice 2 = semantico, indice 1 = fonetico; solo caratteri cinesi. */
export function lookupFrom(index: EtymologyIndex | null): ComponentLookup {
  return (ch) => {
    if (!index) return null;
    const e = etymologyEntry(index, ch);
    if (!e) return null;
    const han = (v: string | null) => (v && HAN.test(v) ? v : null);
    const parts: CharComponents = { semantic: han(e[2]), phonetic: han(e[1]) };
    return parts;
  };
}

/** Parole attive con i nomi dei tag, l'indice dell'etimologia (quando è pronto) e i dati per le viste. */
export function useNetworkData(): {
  items: NetworkItem[] | undefined;
  lookup: ComponentLookup;
  ready: boolean;
} {
  const { data: active } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, archived: 'active' }),
    [],
  );
  const [index, setIndex] = useState<EtymologyIndex | null>(cachedEtymologyIndex());
  useEffect(() => {
    let alive = true;
    void loadEtymologyIndex().then((idx) => {
      if (alive) setIndex(idx);
    });
    return () => {
      alive = false;
    };
  }, []);
  const items = active?.map((item) => ({
    lemma: item.lemma,
    tagNames: item.tags.map((tg) => tg.name),
  }));
  return { items, lookup: lookupFrom(index), ready: index !== null };
}
