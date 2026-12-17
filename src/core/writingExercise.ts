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
  'missingBlock' | 'unknownId' | 'duplicateId' | 'missingField' | 'wordMissing';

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

/**
 * Legge la risposta: ogni blocco comincia con «ID:» e l'ID lega il blocco alla parola (mai per posizione).
 * Controlla blocchi mancanti, ID sconosciuti o doppi, campi vuoti e frase che non contiene la parola.
 * Non applica nulla se c'è anche solo un problema: l'esito è sempre tutto o niente.
 */
export function parseWritingReply(
  raw: string,
  words: readonly WritingWord[],
): ParsedReply {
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
