// Mostra il pinyin rispettando la scelta globale "nascondi pinyin"; ogni sillaba col colore del suo tono (come la vecchia app).
import { parsePinyin, type PinyinToken } from '../core/pinyin';
import { usePreferences } from './PreferencesProvider';

interface Piece {
  text: string;
  tone: number | null;
}

/** Lettera senza segni e in minuscolo, con ü come v (come nel pinyin numerico). */
const plainChar = (c: string) =>
  c
    .normalize('NFD')
    .replace(/[\u0300-\u036f\d]/g, '')
    .toLowerCase()
    .replace('ü', 'v');

/**
 * Divide il testo originale (con i segni) nelle sue sillabe, usando i token già letti dal parser.
 * Se la corrispondenza non torna, restituisce null: il testo resta senza colori.
 */
function piecesOf(text: string, tokens: PinyinToken[]): Piece[] | null {
  const out: Piece[] = [];
  let pos = 0;
  for (const token of tokens) {
    if (token.kind === 'separator') {
      const start = pos;
      while (pos < text.length && !/[\p{L}\d]/u.test(text[pos]!)) pos += 1;
      out.push({ text: text.slice(start, pos), tone: null });
      if (pos === start && token.text.length > 0) return null;
      continue;
    }
    const start = pos;
    let plain = '';
    while (plain.length < token.base.length) {
      const ch = text[pos];
      if (ch === undefined) return null;
      pos += 1;
      plain += plainChar(ch);
    }
    if (plain !== token.base) return null;
    // Segni combinanti e cifre del tono subito dopo la sillaba.
    while (pos < text.length && /[\u0300-\u036f\d]/.test(text[pos]!)) pos += 1;
    out.push({ text: text.slice(start, pos), tone: token.tone });
  }
  if (pos !== text.length) return null;
  return out;
}

/** Pinyin con i toni colorati: ogni sillaba in uno span `tone-N`; senza tono resta testo neutro. */
export function TonedPinyin({ text }: { text: string }) {
  const parsed = parsePinyin(text);
  const pieces = parsed.valid ? piecesOf(text, parsed.tokens) : null;
  if (!pieces) return <>{text}</>;
  return (
    <>
      {pieces.map((p, i) =>
        p.tone ? (
          <span key={i} className={`tone-${p.tone}`}>
            {p.text}
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

export function Pinyin({ text, className = '' }: { text: string; className?: string }) {
  const { showPinyin } = usePreferences();
  if (!showPinyin || !text) return null;
  return (
    <span className={`pinyin ${className}`} lang="zh-Latn-pinyin">
      <TonedPinyin text={text} />
    </span>
  );
}
