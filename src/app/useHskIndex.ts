// Hook che carica (una sola volta, in modo pigro) la lista HSK 3.0 e la restituisce quando è pronta.
import { useEffect, useState } from 'react';
import type { HskIndex } from '../core/hskList';
import { getLoadedHskIndex, loadHskIndex } from '../data/hskList';

export function useHskIndex(): HskIndex | null {
  const [index, setIndex] = useState<HskIndex | null>(getLoadedHskIndex());
  useEffect(() => {
    let alive = true;
    void loadHskIndex().then((i) => {
      if (alive) setIndex(i);
    });
    return () => {
      alive = false;
    };
  }, []);
  return index;
}
