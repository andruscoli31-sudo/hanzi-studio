// Punto esatto in cui si è lasciata un'attività: frase visibile e risposta non ancora inviata. Solo su questo dispositivo.
export interface Place {
  /** Prima frase visibile nella lettura. */
  line?: number;
  /** Risposta scritta a metà, per domanda. */
  draft?: { questionId: string; choice: number | null; reason: string };
}

const key = (id: string) => `hanzi.attivita.${id}`;

export function readPlace(id: string): Place {
  try {
    return (JSON.parse(localStorage.getItem(key(id)) ?? '{}') as Place) ?? {};
  } catch {
    return {};
  }
}

/** `null` toglie il segno (attività conclusa). */
export function savePlace(id: string, patch: Place | null): void {
  try {
    if (!patch) localStorage.removeItem(key(id));
    else localStorage.setItem(key(id), JSON.stringify({ ...readPlace(id), ...patch }));
  } catch {
    /* senza memoria si riprende dal passo salvato nell'archivio */
  }
}
