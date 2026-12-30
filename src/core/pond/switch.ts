// Interruttore interno delle novità 0.16.0 (obiettivi, mascotte, stagno): spento finché tutte le parti non sono pronte.
const READY = false;

/** Accese per tutti, oppure solo su questo dispositivo per provarle. */
export function pondReady(): boolean {
  if (READY) return true;
  try {
    return localStorage.getItem('hanzi.prova.stagno') === '1';
  } catch {
    return false;
  }
}
