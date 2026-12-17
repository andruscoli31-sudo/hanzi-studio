// Esercizio di scrittura dei caratteri: prompt per l'AI e lettura della risposta, un blocco per ID (funzioni pure).
export interface WritingWord {
  zh: string;
  pinyin: string;
  meaning: string;
}

export interface WritingSentence {
  id: number;
  word: WritingWord;
  text: string;
  pinyin: string;
  translation: string;
}

export type ReplyIssueCode =
  | 'missingBlock'
  | 'unknownId'
  | 'duplicateId'
  | 'missingField'
  | 'wordMissing'
  | 'noNumber'
  | 'numberMismatch';

export interface ReplyIssue {
  code: ReplyIssueCode;
  id: number | null;
  detail: string;
}

export interface ParsedReply {
  items: WritingSentence[];
  issues: ReplyIssue[];
}

/** Prompt da copiare nell'AI: una frase per parola, un blocco per ID, con i campi nell'ordine fisso. */
export function buildWritingPrompt(words: readonly WritingWord[], level: string): string {
  const list = words
    .map((w, i) => `${i + 1}. ${w.zh} (${w.pinyin}) — ${w.meaning}`)
    .join('\n');
  return [
    `Sei un assistente per un'app di studio del cinese. Studente italiano, livello HSK circa ${level}.`,
    'Per ogni parola scrivi UNA frase in cinese semplificato che usa esattamente quella parola, con il pinyin e la traduzione in italiano.',
    "Rispondi solo con questi blocchi, uno per parola, nell'ordine indicato, senza altro testo:",
    'ID: numero della parola',
    'TESTO: la frase in cinese',
    'PINYIN: il pinyin della frase, con i toni',
    'TRADUZIONE: la traduzione in italiano',
    '',
    'Parole:',
    list,
  ].join('\n');
}

const FIELD = /^(ID|TESTO|PINYIN|TRADUZIONE)\s*:\s*(.*)$/i;

type Field = 'TESTO' | 'PINYIN' | 'TRADUZIONE';
const NUMBERED = /^\s*(\d+)\s*[.)、．:：]\s*(.*)$/;
const SECTION = /^\s*[#*\s]*(TESTO|PINYIN|TRADUZIONE)\s*\**\s*[:：]\s*\**\s*(.*)$/i;

/**
 * Formato a sezioni numerate (come nelle risposte della vecchia app): «TESTO:», «PINYIN:», «TRADUZIONE:»
 * e poi righe «1. …», «2. …». La frase n si lega al pinyin n e alla traduzione n per NUMERO, mai per posizione:
 * se i numeri non coincidono si segnala quale manca, senza accoppiare in ordine.
 */
function parseNumberedReply(raw: string, words: readonly WritingWord[]): ParsedReply {
  const maps: Record<Field, Map<number, string>> = {
    TESTO: new Map(),
    PINYIN: new Map(),
    TRADUZIONE: new Map(),
  };
  const issues: ReplyIssue[] = [];
  let field: Field | null = null;
  let last: number | null = null;
  for (const line of raw.split(/\r?\n/)) {
    const sec = SECTION.exec(line);
    if (sec) {
      field = sec[1].toUpperCase() as Field;
      last = null;
      if (sec[2].trim()) {
        const num = NUMBERED.exec(sec[2]);
        if (num) {
          last = Number(num[1]);
          maps[field].set(last, num[2].trim());
        } else {
          issues.push({
            code: 'noNumber',
            id: null,
            detail: `${field}: la riga «${sec[2].trim()}» non ha il numero`,
          });
        }
      }
      continue;
    }
    if (!field || !line.trim()) continue;
    const num = NUMBERED.exec(line);
    if (num) {
      last = Number(num[1]);
      maps[field].set(last, num[2].trim());
    } else if (last !== null) {
      // Una riga senza numero dopo una numerata continua quella frase (come nella vecchia app).
      maps[field].set(last, `${maps[field].get(last) ?? ''} ${line.trim()}`.trim());
    } else {
      issues.push({
        code: 'noNumber',
        id: null,
        detail: `${field}: la riga «${line.trim()}» non ha il numero`,
      });
    }
  }

  const items: WritingSentence[] = [];
  words.forEach((word, index) => {
    const n = index + 1;
    const text = maps.TESTO.get(n);
    const pinyin = maps.PINYIN.get(n);
    if (text === undefined) {
      issues.push({
        code: 'missingBlock',
        id: n,
        detail: `manca la frase ${n} in TESTO (${word.zh})`,
      });
      return;
    }
    if (pinyin === undefined) {
      issues.push({
        code: 'numberMismatch',
        id: n,
        detail: `frase ${n}: manca il pinyin ${n} in PINYIN (TESTO e PINYIN non hanno lo stesso numero)`,
      });
      return;
    }
    if (!text.includes(word.zh)) {
      issues.push({
        code: 'wordMissing',
        id: n,
        detail: `frase ${n}: non contiene ${word.zh}`,
      });
      return;
    }
    items.push({ id: n, word, text, pinyin, translation: maps.TRADUZIONE.get(n) ?? '' });
  });
  for (const n of maps.TESTO.keys()) {
    if (n < 1 || n > words.length) {
      issues.push({
        code: 'unknownId',
        id: n,
        detail: `frase ${n} non è tra quelle richieste`,
      });
    }
  }
  for (const n of maps.PINYIN.keys()) {
    if (!maps.TESTO.has(n)) {
      issues.push({
        code: 'numberMismatch',
        id: n,
        detail: `pinyin ${n} senza frase ${n} in TESTO`,
      });
    }
  }
  return issues.length ? { items: [], issues } : { items, issues };
}

/**
 * Legge la risposta: ogni blocco comincia con «ID:» e l'ID lega il blocco alla parola (mai per posizione).
 * Controlla blocchi mancanti, ID sconosciuti o doppi, campi vuoti e frase che non contiene la parola.
 * Non applica nulla se c'è anche solo un problema: l'esito è sempre tutto o niente.
 */
export function parseWritingReply(
  raw: string,
  words: readonly WritingWord[],
): ParsedReply {
  // Formato a sezioni numerate (vecchia app): niente blocchi «ID:», ma intestazioni TESTO/PINYIN.
  if (!/^\s*ID\s*:/im.test(raw) && /^\s*[#*\s]*TESTO\s*\**\s*[:：]/im.test(raw)) {
    return parseNumberedReply(raw, words);
  }
  const blocks = new Map<
    number,
    Partial<Record<'TESTO' | 'PINYIN' | 'TRADUZIONE', string>>
  >();
  const issues: ReplyIssue[] = [];
  let current: Partial<Record<'TESTO' | 'PINYIN' | 'TRADUZIONE', string>> | null = null;

  for (const line of raw.split(/\r?\n/)) {
    const m = FIELD.exec(line.trim());
    if (!m) continue;
    const key = m[1].toUpperCase();
    if (key === 'ID') {
      const id = Number(m[2].trim());
      if (blocks.has(id))
        issues.push({ code: 'duplicateId', id, detail: `ID ${id} ripetuto` });
      current = {};
      if (Number.isInteger(id)) blocks.set(id, current);
      continue;
    }
    if (!current) continue;
    current[key as 'TESTO' | 'PINYIN' | 'TRADUZIONE'] = m[2].trim();
  }

  const items: WritingSentence[] = [];
  words.forEach((word, index) => {
    const id = index + 1;
    const block = blocks.get(id);
    if (!block) {
      issues.push({
        code: 'missingBlock',
        id,
        detail: `manca il blocco ID: ${id} (${word.zh})`,
      });
      return;
    }
    const text = block.TESTO ?? '';
    const pinyin = block.PINYIN ?? '';
    const translation = block.TRADUZIONE ?? '';
    if (!text || !pinyin) {
      issues.push({
        code: 'missingField',
        id,
        detail: `ID ${id}: servono TESTO e PINYIN`,
      });
      return;
    }
    if (!text.includes(word.zh)) {
      issues.push({
        code: 'wordMissing',
        id,
        detail: `ID ${id}: la frase non contiene ${word.zh}`,
      });
      return;
    }
    items.push({ id, word, text, pinyin, translation });
  });

  for (const id of blocks.keys()) {
    if (id < 1 || id > words.length) {
      issues.push({
        code: 'unknownId',
        id,
        detail: `ID ${id} non è tra quelli richiesti`,
      });
    }
  }
  return issues.length ? { items: [], issues } : { items, issues };
}

/** Testo da salvare in archivio: frase e pinyin per riga, come un piccolo testo da leggere. */
export function sentencesAsText(items: readonly WritingSentence[]): string {
  return items.map((s) => `${s.text}\n${s.pinyin}\n${s.translation}`).join('\n\n');
}

/** La frase con la parola sostituita da un segnaposto, per l'esercizio. */
export function blankedSentence(s: WritingSentence): string {
  return s.text.replace(s.word.zh, '＿＿');
}
