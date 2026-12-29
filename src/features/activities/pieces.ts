// Divide una frase in pezzi che non vanno spezzati a capo: ogni parola con la sua punteggiatura.
import type { Token } from '../../core/reader';

/** Segni che aprono: stanno attaccati alla parola dopo; tutti gli altri a quella prima. */
const OPENING = /[“‘《〈（「『【\s]+$/u;

export interface Piece {
  before: string;
  /** Posizione della parola tra i token; null per un pezzo di soli segni. */
  word: number | null;
  after: string;
}

/** Parole con la loro punteggiatura, così una riga non comincia mai con una virgola. */
export function piecesOf(tokens: readonly Token[]): Piece[] {
  const out: Piece[] = [];
  let before = '';
  tokens.forEach((t, i) => {
    if (t.kind === 'word') {
      out.push({ before, word: i, after: '' });
      before = '';
      return;
    }
    const opening = OPENING.exec(t.text)?.[0] ?? '';
    const closing = t.text.slice(0, t.text.length - opening.length);
    const last = out.at(-1);
    if (last) last.after += closing;
    else if (closing) out.push({ before: '', word: null, after: closing });
    before = opening;
  });
  if (before) out.push({ before, word: null, after: '' });
  return out;
}
