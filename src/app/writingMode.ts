// Modalità di scrittura scelta in Impostazioni: «classica» (pad con riconoscimento, dalla vecchia app, predefinita) o «tratti» (hanzi-writer, guida tratto per tratto).
export type WritingMode = 'strokes' | 'classic';

export const WRITING_MODE_KEY = 'writing.mode';
export const WRITING_MODE_EVENT = 'hanzi:writing-mode';
export const DEFAULT_WRITING_MODE: WritingMode = 'classic';

export function readWritingMode(): WritingMode {
  try {
    const v = window.localStorage.getItem(WRITING_MODE_KEY);
    return v === 'classic' || v === 'strokes' ? v : DEFAULT_WRITING_MODE;
  } catch {
    return DEFAULT_WRITING_MODE;
  }
}

export function saveWritingMode(mode: WritingMode): void {
  try {
    window.localStorage.setItem(WRITING_MODE_KEY, mode);
  } catch {
    // Archiviazione non disponibile: la scelta vale per questa sessione.
  }
  window.dispatchEvent(new Event(WRITING_MODE_EVENT));
}
