// Caricamento pigro della lista HSK 3.0 (importazione dinamica: non pesa sul primo avvio) e indice già caricato.
import { buildHskIndex, parseHsk30 } from '../core/hskList';
import type { HskIndex } from '../core/hskList';

let pending: Promise<HskIndex> | null = null;
let loaded: HskIndex | null = null;

/** Carica e analizza la lista la prima volta che serve; le volte dopo restituisce lo stesso indice. */
export function loadHskIndex(): Promise<HskIndex> {
  pending ??= import('./hsk30/hsk30.js?raw')
    .then((m) => {
      loaded = buildHskIndex(parseHsk30(m.default));
      return loaded;
    })
    .catch((e: unknown) => {
      pending = null; // si potrà riprovare
      throw e;
    });
  return pending;
}

/** L'indice, se è già stato caricato (uso sincrono: migrazione e salvataggio dei lemmi). */
export function getLoadedHskIndex(): HskIndex | null {
  return loaded;
}
