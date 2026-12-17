// Scorciatoie da tastiera del ripasso: 1–4 votano, Spazio o Invio girano la carta, Backspace o Z annullano.
import type { Rating } from './model';

/** Quello che serve di un evento da tastiera (così si prova senza il browser). */
export interface KeyLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

/** Voto per un tasto da 1 a 4 (stessi voti dello swipe: 1 = Non la so … 4 = Facile); null per gli altri tasti. */
export function ratingFromKey(key: string): Rating | null {
  return key === '1' || key === '2' || key === '3' || key === '4'
    ? (Number(key) as Rating)
    : null;
}

/** Spazio o Invio: girano la carta (o proseguono dopo un errore). */
export function isFlipKey(e: KeyLike): boolean {
  return (e.key === ' ' || e.key === 'Enter') && !e.ctrlKey && !e.metaKey && !e.altKey;
}

/** Backspace, Z, oppure Ctrl/Cmd+Z: annullano l'ultima risposta. */
export function isUndoKey(e: KeyLike): boolean {
  if (e.altKey) return false;
  if (e.ctrlKey || e.metaKey) return e.key.toLowerCase() === 'z' && !e.shiftKey;
  return e.key === 'Backspace' || (e.key.toLowerCase() === 'z' && !e.shiftKey);
}
