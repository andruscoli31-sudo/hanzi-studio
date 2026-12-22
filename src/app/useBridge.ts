// Legge dal ponte con Interactive e rilegge quando cambia qualcosa, qui o nell'altra app.
import { useEffect, useState } from 'react';
import type { BridgeService } from '../data/bridge';
import { useData } from './DataContext';

export function useBridgeQuery<T>(
  query: (bridge: BridgeService) => Promise<T>,
  deps: unknown[],
): T | undefined {
  const { repo, bridge } = useData();
  const [data, setData] = useState<T | undefined>(undefined);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const again = () => setVersion((v) => v + 1);
    const stops = [bridge.subscribe(again), repo.subscribe(again)];
    return () => stops.forEach((f) => f());
  }, [bridge, repo]);
  useEffect(() => {
    let alive = true;
    query(bridge).then(
      (d) => {
        if (alive) setData(d);
      },
      () => undefined, // deposito comune non disponibile: la sezione non compare
    );
    return () => {
      alive = false;
    };
    // La query cambia a ogni disegno: contano solo le dipendenze dichiarate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bridge, version, ...deps]);
  return data;
}
