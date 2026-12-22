// Hook per leggere il catalogo di partenza (sola lettura): dati, attesa ed errore, con nuovo tentativo.
import { useCallback, useEffect, useState } from 'react';
import { useData } from './DataContext';
import type { CatalogGrammar } from '../core/catalogo';
import type { CatalogSource } from '../data/catalogo';

export interface CatalogQuery<T> {
  /** undefined finché la lettura non è finita (o se non è riuscita). */
  data: T | undefined;
  failed: boolean;
  retry: () => void;
}

export function useCatalogQuery<T>(
  query: (catalog: CatalogSource) => Promise<T>,
  deps: unknown[],
): CatalogQuery<T> {
  const { catalog } = useData();
  const [state, setState] = useState<{ data?: T; failed: boolean }>({ failed: false });
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => catalog.subscribe(retry), [catalog, retry]);
  useEffect(() => {
    let alive = true;
    query(catalog).then(
      (data) => alive && setState({ data, failed: false }),
      () => alive && setState({ failed: true }),
    );
    return () => {
      alive = false;
    };
    // La query cambia a ogni render: si rilancia solo quando cambiano le dipendenze dichiarate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, version, ...deps]);

  return { data: state.data, failed: state.failed, retry };
}

/** Tutte le schede di grammatica del catalogo. */
export function useGrammarCards(): CatalogQuery<CatalogGrammar[]> {
  return useCatalogQuery((c) => c.grammar(), []);
}
