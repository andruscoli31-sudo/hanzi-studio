// Bozze: parole incomplete, prompt da copiare per l'AI, lettura e controllo della risposta in JSON (con riga degli errori), anteprima delle modifiche.
import { pinyinNormalize, parsePinyin } from './pinyin';
import type { Lemma } from './model';
import { meaningText } from './lemmaText';

/** Perché una parola è una bozza. */
export type DraftReason = 'noMeaning' | 'noPinyin' | 'outOfList';

export interface Draft {
  lemma: Lemma;
  reasons: DraftReason[];
}

/** Incompleta se manca il significato (italiano), manca il pinyin, o non è nella lista HSK 3.0. */
export function draftReasons(
  lemma: Pick<Lemma, 'meaningsIt' | 'pinyin' | 'hskState'>,
): DraftReason[] {
  const reasons: DraftReason[] = [];
  if (!lemma.meaningsIt.some((m) => m.trim())) reasons.push('noMeaning');
  if (!lemma.pinyin.trim()) reasons.push('noPinyin');
  if (lemma.hskState === 'fuori lista') reasons.push('outOfList');
  return reasons;
}

/** Le bozze: lemmi non archiviati con almeno un motivo, dai più recenti. */
export function listDrafts(lemmas: readonly Lemma[]): Draft[] {
  return lemmas
    .filter((l) => !l.archived)
    .map((lemma) => ({ lemma, reasons: draftReasons(lemma) }))
    .filter((d) => d.reasons.length > 0)
    .sort((a, b) => b.lemma.createdAt.localeCompare(a.lemma.createdAt));
}

/** Segnaposto del prompt: l'elenco delle parole, e (solo per il prompt di impaginazione) il livello medio. */
export const PROMPT_WORDS = '{{words}}';
export const PROMPT_LEVEL = '{{level}}';

/** Una parola per riga, con i dati che si conoscono: l'AI completa il resto. */
export function wordLine(lemma: Lemma): string {
  const known = [lemma.pinyin ? lemma.pinyin : null, meaningText(lemma) || null].filter(
    Boolean,
  );
  return known.length ? `${lemma.simplified} (${known.join(' — ')})` : lemma.simplified;
}

/** Il prompt con l'elenco delle parole al posto di `{{words}}` (se il testo non lo contiene, l'elenco va in fondo). */
export function fillPrompt(
  template: string,
  lemmas: readonly Lemma[],
  level: string | number = '',
): string {
  const words = lemmas.map(wordLine).join('\n');
  const withLevel = template.split(PROMPT_LEVEL).join(String(level));
  return withLevel.includes(PROMPT_WORDS)
    ? withLevel.split(PROMPT_WORDS).join(words)
    : `${withLevel.trimEnd()}\n\n${words}`;
}

/** «Copia selezionate»: le parole in formato testo, una per riga. */
export function selectionText(lemmas: readonly Lemma[]): string {
  return lemmas.map(wordLine).join('\n');
}

/** Livello HSK medio (arrotondato per eccesso) delle parole che ne hanno uno; null se nessuna. */
export function averageHskLevel(lemmas: readonly Lemma[]): number | null {
  const levels = lemmas
    .map((l) => l.hskLevel)
    .filter((l): l is NonNullable<typeof l> => !!l);
  if (!levels.length) return null;
  return Math.ceil(levels.reduce<number>((a, b) => a + b, 0) / levels.length);
}

// ---------- risposta dell'AI ----------

export type DraftIssueCode =
  | 'syntax'
  | 'notArray'
  | 'notObject'
  | 'noZh'
  | 'badField'
  | 'badPinyin'
  | 'unknownWord'
  | 'empty';

/** Un problema nella risposta; `line` è la riga del testo incollato (1 = la prima), null se non si sa. */
export interface DraftIssue {
  code: DraftIssueCode;
  line: number | null;
  /** Caratteri della parola coinvolta, il nome del campo o il messaggio dell'analizzatore. */
  detail?: string;
}

export interface DraftItem {
  /** Riga in cui comincia l'elemento. */
  line: number | null;
  zh: string;
  py?: string;
  en?: string[];
  it?: string[];
  note?: string;
}

export interface DraftParse {
  items: DraftItem[];
  issues: DraftIssue[];
  /** Vero se non si è potuto leggere niente (JSON non valido o non è un elenco). */
  fatal: boolean;
}

/** Riga (da 1) di una posizione nel testo. */
export function lineAt(text: string, position: number): number {
  let line = 1;
  for (let i = 0; i < Math.min(position, text.length); i++) if (text[i] === '\n') line++;
  return line;
}

/** Toglie le righe con le recinzioni ``` (le lascia vuote, così i numeri di riga restano quelli incollati). */
export function stripFences(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  return lines.map((l) => (/^\s*```/.test(l) ? '' : l)).join('\n');
}

/** Riga di inizio di ogni elemento di primo livello: gli oggetti dentro l'elenco (o l'oggetto singolo). */
export function locateItemLines(text: string): number[] {
  const lines: number[] = [];
  let depth = 0;
  let line = 1;
  let inString = false;
  let rootIsArray: boolean | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\n') line++;
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === '[' || c === '{') {
      if (depth === 0) rootIsArray = c === '[';
      if (c === '{' && ((rootIsArray && depth === 1) || (!rootIsArray && depth === 0)))
        lines.push(line);
      depth++;
    } else if (c === ']' || c === '}') depth--;
  }
  return lines;
}

/**
 * Riga dell'errore di sintassi. Si usa la posizione che l'analizzatore indica nel messaggio; se non c'è
 * (alcuni motori danno solo il pezzo di testo), si cerca il primo prefisso che non è solo «incompleto».
 */
function syntaxLine(text: string, message: string): number | null {
  const byLine = /line (\d+)/i.exec(message);
  if (byLine) return Number(byLine[1]);
  const byPos = /position (\d+)/i.exec(message);
  if (byPos) return lineAt(text, Number(byPos[1]));
  // Senza posizione il messaggio riporta il tratto di testo intorno al simbolo inatteso: lo si cerca nel testo.
  const token = /Unexpected token '(.)'/.exec(message)?.[1];
  const snippet = /,\s*(?:\.\.\.)?"([\s\S]*)"(?:\.\.\.)? is not valid JSON/.exec(
    message,
  )?.[1];
  if (token && snippet) {
    const at = text.indexOf(snippet);
    if (at >= 0) {
      let best = -1;
      for (let i = snippet.indexOf(token); i >= 0; i = snippet.indexOf(token, i + 1))
        if (
          best < 0 ||
          Math.abs(i - snippet.length / 2) < Math.abs(best - snippet.length / 2)
        )
          best = i;
      return lineAt(text, at + best);
    }
  }
  return null;
}

const SPLIT = /[;；|\n]+/;

function asList(value: unknown): string[] | null {
  if (typeof value === 'string')
    return value
      .split(SPLIT)
      .map((s) => s.trim())
      .filter(Boolean);
  if (Array.isArray(value) && value.every((v) => typeof v === 'string'))
    return (value as string[]).map((s) => s.trim()).filter(Boolean);
  return null;
}

/** Legge la risposta dell'AI: un elenco di oggetti `{ zh, py, en, it, note }` (anche dentro ```json). */
export function parseDraftResponse(raw: string): DraftParse {
  const text = stripFences(raw);
  if (!text.trim())
    return { items: [], issues: [{ code: 'empty', line: null }], fatal: true };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return {
      items: [],
      issues: [{ code: 'syntax', line: syntaxLine(text, message), detail: message }],
      fatal: true,
    };
  }
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object'
      ? [data]
      : null;
  if (!list) return { items: [], issues: [{ code: 'notArray', line: 1 }], fatal: true };
  const lines = locateItemLines(text);
  const items: DraftItem[] = [];
  const issues: DraftIssue[] = [];
  list.forEach((entry, i) => {
    const line = lines[i] ?? null;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      issues.push({ code: 'notObject', line });
      return;
    }
    const o = entry as Record<string, unknown>;
    const zh = typeof o.zh === 'string' ? o.zh.replace(/\s+/g, '') : '';
    if (!zh) {
      issues.push({ code: 'noZh', line });
      return;
    }
    const item: DraftItem = { line, zh };
    let ok = true;
    for (const field of ['py', 'note'] as const) {
      if (o[field] === undefined || o[field] === null) continue;
      if (typeof o[field] !== 'string') {
        issues.push({ code: 'badField', line, detail: `${zh}: ${field}` });
        ok = false;
      } else if ((o[field] as string).trim()) item[field] = (o[field] as string).trim();
    }
    for (const field of ['en', 'it'] as const) {
      if (o[field] === undefined || o[field] === null) continue;
      const l = asList(o[field]);
      if (!l) {
        issues.push({ code: 'badField', line, detail: `${zh}: ${field}` });
        ok = false;
      } else if (l.length) item[field] = l;
    }
    if (ok) items.push(item);
  });
  return { items, issues, fatal: false };
}

// ---------- anteprima e applicazione ----------

export type DraftField = 'pinyin' | 'meaningsIt' | 'meaningsEn' | 'notes';

export interface FieldChange {
  field: DraftField;
  from: string;
  to: string;
}

/** Le modifiche a una parola: l'anteprima mostra `fields`, l'applicazione usa `patch`. */
export interface DraftChange {
  lemmaId: string;
  zh: string;
  line: number | null;
  fields: FieldChange[];
  patch: {
    pinyin?: string;
    meaningsIt?: string[];
    meaningsEn?: string[];
    notes?: string;
  };
}

export interface DraftPlan {
  changes: DraftChange[];
  issues: DraftIssue[];
  /** Parole della risposta già uguali a quelle dell'archivio (niente da cambiare). */
  unchanged: number;
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Confronta la risposta con le parole dell'archivio (per caratteri) e dice che cosa cambierebbe, campo per
 * campo. Un campo vuoto nella risposta non cancella niente; le note si aggiungono a quelle esistenti.
 */
export function planDraftChanges(
  items: readonly DraftItem[],
  lemmas: readonly Lemma[],
): DraftPlan {
  const byZh = new Map<string, Lemma[]>();
  for (const l of lemmas) {
    if (l.archived) continue;
    const list = byZh.get(l.simplified);
    if (list) list.push(l);
    else byZh.set(l.simplified, [l]);
  }
  const changes: DraftChange[] = [];
  const issues: DraftIssue[] = [];
  let unchanged = 0;
  const done = new Set<string>();
  for (const item of items) {
    const candidates = byZh.get(item.zh);
    if (!candidates) {
      issues.push({ code: 'unknownWord', line: item.line, detail: item.zh });
      continue;
    }
    if (item.py && !parsePinyin(item.py).valid) {
      issues.push({
        code: 'badPinyin',
        line: item.line,
        detail: `${item.zh}: ${item.py}`,
      });
      continue;
    }
    const lemma =
      candidates.find((c) => !done.has(c.id) && draftReasons(c).length > 0) ??
      candidates.find((c) => !done.has(c.id)) ??
      candidates[0];
    done.add(lemma.id);
    const fields: FieldChange[] = [];
    const patch: DraftChange['patch'] = {};
    if (item.py) {
      const py = pinyinNormalize(item.py);
      if (py !== lemma.pinyin) {
        fields.push({ field: 'pinyin', from: lemma.pinyin, to: py });
        patch.pinyin = py;
      }
    }
    if (item.it && !sameList(item.it, lemma.meaningsIt)) {
      fields.push({
        field: 'meaningsIt',
        from: lemma.meaningsIt.join('; '),
        to: item.it.join('; '),
      });
      patch.meaningsIt = item.it;
    }
    if (item.en && !sameList(item.en, lemma.meaningsEn)) {
      fields.push({
        field: 'meaningsEn',
        from: lemma.meaningsEn.join('; '),
        to: item.en.join('; '),
      });
      patch.meaningsEn = item.en;
    }
    if (item.note && !lemma.notes.includes(item.note)) {
      const notes = lemma.notes ? `${lemma.notes}\n${item.note}` : item.note;
      fields.push({ field: 'notes', from: lemma.notes, to: notes });
      patch.notes = notes;
    }
    if (fields.length)
      changes.push({ lemmaId: lemma.id, zh: item.zh, line: item.line, fields, patch });
    else unchanged++;
  }
  return { changes, issues, unchanged };
}
