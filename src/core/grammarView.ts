// Grammatica, solo presentazione: formula della struttura a blocchi e differenza tra frase sbagliata e giusta.

/** Un pezzo della formula: parola cinese fissa, parte da riempire o segno (+, /, virgola). */
export type PatternToken =
  | { kind: 'fixed'; text: string; pinyin: string | null }
  | { kind: 'slot'; text: string }
  | { kind: 'plus' | 'or' | 'comma' };

/** La formula: pezzi in fila; i gruppi tra parentesi sono facoltativi. */
export type PatternPart = PatternToken | { kind: 'optional'; parts: PatternToken[] };

const CJK = /[\u3400-\u9fff]/;
const SEPARATORS = /[()+/,，]/;

/** Divide la formula in pezzi grezzi: segni, parole cinesi, parole latine. */
function rawTokens(pattern: string): string[] {
  return pattern.match(/[()+/,，]|[\u3400-\u9fff…]+|[^\s()+/,，\u3400-\u9fff…]+/g) ?? [];
}

/** Pinyin delle parole fisse, letto dalla formula in pinyin con la stessa forma (null se non si allinea). */
function fixedPinyin(pattern: string, patternPinyin: string): (string | null)[] {
  const chunks = (s: string) => s.split(SEPARATORS).map((c) => c.trim());
  const zh = chunks(pattern);
  const py = chunks(patternPinyin);
  const out: (string | null)[] = [];
  zh.forEach((chunk, i) => {
    const words = chunk.split(/\s+/).filter(Boolean);
    const fixed = words.filter((w) => CJK.test(w));
    if (fixed.length === 0) return;
    const pyWords = (py[i] ?? '').split(/\s+/).filter(Boolean);
    if (zh.length !== py.length) {
      fixed.forEach(() => out.push(null));
    } else if (words.length === 1) {
      out.push(py[i] || null);
    } else if (pyWords.length === words.length) {
      words.forEach((w, j) => {
        if (CJK.test(w)) out.push(pyWords[j]);
      });
    } else {
      fixed.forEach(() => out.push(null));
    }
  });
  return out;
}

/**
 * Legge una formula come «既然 + fatto noto, (soggetto +) 就 + conclusione».
 * Le parole cinesi sono fisse; le parole latine vicine formano una parte da riempire;
 * le parentesi segnano un gruppo facoltativo.
 */
export function parsePattern(pattern: string, patternPinyin = ''): PatternPart[] {
  const pinyin = fixedPinyin(pattern, patternPinyin);
  let fixedIndex = 0;
  const top: PatternPart[] = [];
  let group: PatternToken[] | null = null;
  const push = (t: PatternToken) => {
    const list = group ?? top;
    const last = list[list.length - 1];
    // Parole latine consecutive: una sola parte da riempire («fatto noto»).
    if (t.kind === 'slot' && last && last.kind === 'slot') {
      list[list.length - 1] = { kind: 'slot', text: `${last.text} ${t.text}` };
      return;
    }
    list.push(t);
  };
  for (const raw of rawTokens(pattern)) {
    if (raw === '(') {
      group = [];
    } else if (raw === ')') {
      if (group && group.length) top.push({ kind: 'optional', parts: group });
      group = null;
    } else if (raw === '+') push({ kind: 'plus' });
    else if (raw === '/') push({ kind: 'or' });
    else if (raw === ',' || raw === '，') push({ kind: 'comma' });
    else if (CJK.test(raw))
      push({ kind: 'fixed', text: raw, pinyin: pinyin[fixedIndex++] ?? null });
    else push({ kind: 'slot', text: raw });
  }
  if (group && group.length) top.push({ kind: 'optional', parts: group });
  return top;
}

/** Un tratto di frase, segnato se cambia rispetto all'altra frase della coppia. */
export interface DiffSegment {
  text: string;
  changed: boolean;
}

function segments(chars: string[], keep: boolean[]): DiffSegment[] {
  const out: DiffSegment[] = [];
  chars.forEach((c, i) => {
    const changed = !keep[i];
    const last = out[out.length - 1];
    if (last && last.changed === changed) last.text += c;
    else out.push({ text: c, changed });
  });
  return out;
}

/**
 * Differenza carattere per carattere (sottosequenza comune più lunga) tra la frase sbagliata e la giusta:
 * i caratteri fuori dalla parte comune sono quelli che cambiano. La punteggiatura conta come gli altri.
 */
export function diffSentences(
  wrong: string,
  right: string,
): { wrong: DiffSegment[]; right: DiffSegment[] } {
  const a = [...wrong];
  const b = [...right];
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      dp[i][j] =
        a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const keepA = new Array<boolean>(a.length).fill(false);
  const keepB = new Array<boolean>(b.length).fill(false);
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      keepA[i++] = true;
      keepB[j++] = true;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return { wrong: segments(a, keepA), right: segments(b, keepB) };
}

/** Divide una frase segnando le parole della struttura (le più lunghe prima), per evidenziarle. */
export function markWords(text: string, words: string[]): DiffSegment[] {
  const list = [...new Set(words.filter(Boolean))].sort((x, y) => y.length - x.length);
  const out: DiffSegment[] = [];
  let i = 0;
  let plain = '';
  while (i < text.length) {
    const w = list.find((x) => text.startsWith(x, i));
    if (w) {
      if (plain) out.push({ text: plain, changed: false });
      plain = '';
      out.push({ text: w, changed: true });
      i += w.length;
    } else {
      plain += text[i++];
    }
  }
  if (plain) out.push({ text: plain, changed: false });
  return out;
}

/** Divide il titolo «既然…就…: «visto che»» in struttura e traduzione; senza «: » resta intero. */
export function splitTitle(title: string): { head: string; gloss: string } {
  const at = title.indexOf(': ');
  if (at < 0) return { head: title, gloss: '' };
  return { head: title.slice(0, at), gloss: title.slice(at + 2) };
}
