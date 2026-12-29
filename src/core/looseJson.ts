// JSON scritto da un'AI: trova il blocco nel testo e ripara i difetti di forma, senza mai aggiungere o cambiare contenuti.

export type Repair =
  | 'textAround'
  | 'quotes'
  | 'innerQuotes'
  | 'commas'
  | 'comments'
  | 'lineBreaks'
  | 'escapes'
  | 'closed'
  | 'joined';

export type LooseResult =
  | { ok: true; values: unknown[]; repairs: Repair[] }
  | { ok: false; error: 'noJson' | 'badJson' | 'cut'; near?: string };

const OPEN_QUOTES = '“”„‟«»';

/**
 * Ripulisce un testo che inizia con `{` o `[` fino alla chiusura del blocco. Restituisce anche dove finisce,
 * per cercare altri blocchi dopo. `null` se il testo si interrompe dentro una stringa: manca del contenuto.
 */
function clean(text: string, from: number, repairs: Set<Repair>) {
  const stack: string[] = [];
  let out = '';
  let i = from;
  const skip = (at: number) => {
    let j = at;
    while (j < text.length && /\s/.test(text[j])) j++;
    return j;
  };
  /** Un `"` chiude la stringa solo se dopo c'è quello che nel JSON può seguirla. */
  const closes = (at: number): boolean => {
    const j = skip(at + 1);
    const c = text[j];
    if (c === undefined || c === '}' || c === ']' || c === ':') return true;
    if (c !== ',') return false;
    const n = text[skip(j + 1)];
    return n === undefined || `"{[}]${OPEN_QUOTES}`.includes(n) || /[-\dtfn/]/.test(n);
  };
  while (i < text.length) {
    const c = text[i];
    if (c === '"' || OPEN_QUOTES.includes(c)) {
      const curly = c !== '"';
      if (curly) repairs.add('quotes');
      let s = '';
      i++;
      let closed = false;
      for (; i < text.length; i++) {
        const ch = text[i];
        if (ch === '\\') {
          const n = text[i + 1];
          if (n !== undefined && '"\\/bfnrt'.includes(n)) s += ch + n;
          else if (n === 'u' && /^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6)))
            s += ch + n;
          else {
            repairs.add('escapes');
            s += n ?? '';
          }
          i++;
          continue;
        }
        if (ch === '"' || (curly && OPEN_QUOTES.includes(ch))) {
          if (closes(i)) {
            closed = true;
            i++;
            break;
          }
          repairs.add('innerQuotes');
          s += ch === '"' ? '\\"' : ch;
          continue;
        }
        if (ch === '\n' || ch === '\r' || ch === '\t') {
          repairs.add('lineBreaks');
          if (ch !== '\r') s += ch === '\n' ? '\\n' : '\\t';
          continue;
        }
        s += ch;
      }
      if (!closed) return null;
      out += `"${s}"`;
      continue;
    }
    if (c === '/' && (text[i + 1] === '/' || text[i + 1] === '*')) {
      repairs.add('comments');
      const end =
        text[i + 1] === '/' ? text.indexOf('\n', i) : text.indexOf('*/', i + 2) + 2;
      i = end < 2 ? text.length : end;
      continue;
    }
    if (c === '，' || c === '：') {
      repairs.add('quotes');
      out += c === '，' ? ',' : ':';
      i++;
      continue;
    }
    if (c === ',') {
      const n = text[skip(i + 1)];
      if (n === '}' || n === ']' || n === undefined || n === ',') {
        repairs.add('commas');
        i++;
        continue;
      }
    }
    if (c === '{' || c === '[') {
      // Tra due oggetti di un elenco manca la virgola.
      if (/[}\]"]\s*$/.test(out)) {
        repairs.add('commas');
        out += ',';
      }
      stack.push(c);
    }
    if (c === '}' || c === ']') stack.pop();
    out += c;
    i++;
    if (!stack.length) return { json: out, end: i };
  }
  repairs.add('closed');
  while (stack.length) out += stack.pop() === '{' ? '}' : ']';
  return { json: out, end: i };
}

/** Tutti i blocchi JSON di un testo (di solito uno). Prova prima il testo com'è, poi lo ripara. */
export function parseLooseJson(text: string): LooseResult {
  const source = text.replace(/^\uFEFF/, '');
  const repairs = new Set<Repair>();
  const values: unknown[] = [];
  let failed: LooseResult | null = null;
  let at = source.search(/\{\s*(["“”„«»]|\/\/|\/\*|\})|\[\s*\{/);
  if (at < 0) return { ok: false, error: 'noJson' };
  const outside = source.slice(0, at);
  if (/[^\s`]/.test(outside.replace(/```\s*json/i, ''))) repairs.add('textAround');
  while (at >= 0 && at < source.length) {
    // Il testo com'è vale solo se arriva in fondo da solo; altrimenti si legge fino alla chiusura del blocco.
    const mine = new Set<Repair>();
    const block = clean(source, at, mine);
    if (!block) {
      failed ??= { ok: false, error: 'cut', near: source.slice(-60).trim() };
      break;
    }
    try {
      values.push(JSON.parse(block.json));
      mine.forEach((r) => repairs.add(r));
    } catch {
      failed ??= { ok: false, error: 'badJson', near: source.slice(at, at + 60).trim() };
    }
    const rest = source.slice(block.end);
    const next = rest.search(/\{\s*["“”„«»]|\[\s*\{/);
    if (/[^\s`]/.test(next < 0 ? rest : rest.slice(0, next))) repairs.add('textAround');
    at = next < 0 ? -1 : block.end + next;
  }
  if (!values.length) return failed ?? { ok: false, error: 'noJson' };
  // Un blocco letto e uno interrotto: si dice che manca qualcosa, invece di tenere metà materiale in silenzio.
  if (failed) return failed;
  if (values.length > 1) repairs.add('joined');
  return { ok: true, values, repairs: [...repairs] };
}
