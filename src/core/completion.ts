// Completamento dell'archivio con un AI esterno, copia e incolla: parole incomplete, prompt numerato, lettura della risposta, piano che riempie solo i campi vuoti.
import type { Example, HskLevel, Lemma } from './model';
import { HSK_LEVELS } from './model';
import { pinyinNormalize } from './pinyin';
import { meaningList } from './lemmaText';

/** Un campo che il completamento può riempire. Aggiungerne uno nuovo = aggiungere una voce qui. */
export interface CompletionField {
  id: string;
  label: string;
  missing: (lemma: Lemma, examples: readonly Example[]) => boolean;
}

export const COMPLETION_FIELDS: readonly CompletionField[] = [
  { id: 'pinyin', label: 'pinyin', missing: (l) => !l.pinyin.trim() },
  {
    id: 'meaning',
    label: 'significato',
    missing: (l) => !meaningList(l).some((m) => m.trim()),
  },
  { id: 'level', label: 'livello HSK', missing: (l) => l.hskLevel === null },
  { id: 'example', label: 'frase', missing: (_l, ex) => ex.length === 0 },
];

/** Campi mancanti di una parola (vuoto = completa). */
export function missingFields(lemma: Lemma, examples: readonly Example[]): string[] {
  return COMPLETION_FIELDS.filter((f) => f.missing(lemma, examples)).map((f) => f.id);
}

/** Parole con almeno un campo mancante, prima quelle con più campi vuoti, poi per livello e caratteri. */
export function incompleteLemmas(
  lemmas: readonly Lemma[],
  examplesOf: (lemmaId: string) => readonly Example[],
): { lemma: Lemma; missing: string[] }[] {
  return lemmas
    .filter((l) => !l.archived)
    .map((lemma) => ({ lemma, missing: missingFields(lemma, examplesOf(lemma.id)) }))
    .filter((x) => x.missing.length > 0)
    .sort(
      (a, b) =>
        b.missing.length - a.missing.length ||
        (a.lemma.hskLevel ?? 99) - (b.lemma.hskLevel ?? 99) ||
        a.lemma.simplified.localeCompare(b.lemma.simplified, 'zh'),
    );
}

/** Il prompt con il numero di ogni parola e i campi che servono, più il formato della risposta. */
export function completionPrompt(
  batch: readonly { lemma: Lemma; missing: string[] }[],
): string {
  const head = [
    'Completa le parole cinesi elencate. Per ogni numero rispondi con UNA sola riga, nel formato:',
    'N | pinyin | significato in italiano | livello HSK 3.0 (1-9) | frase cinese | pinyin della frase | traduzione italiana della frase',
    'Lascia vuoti (ma mantieni i separatori |) i campi che non servono. Usa solo i campi indicati per ogni parola.',
    '',
  ];
  const lines = batch.map(({ lemma, missing }, i) => {
    const labels = missing
      .map((id) => COMPLETION_FIELDS.find((f) => f.id === id)?.label ?? id)
      .join(', ');
    return `${i + 1}. ${lemma.simplified} — da completare: ${labels}`;
  });
  return [...head, ...lines].join('\n');
}

export interface CompletionRow {
  n: number;
  pinyin: string;
  meaning: string;
  level: HskLevel | null;
  sentence: string;
  sentencePinyin: string;
  sentenceTranslation: string;
  line: number;
}

export interface CompletionParse {
  rows: CompletionRow[];
  issues: {
    line: number;
    text: string;
    reason: 'format' | 'number' | 'level' | 'sentence';
  }[];
}

/** Legge la risposta: una riga per numero, campi separati da «|». Le righe non valide si segnalano, non si indovinano. */
export function parseCompletion(raw: string, batchSize: number): CompletionParse {
  const rows: CompletionRow[] = [];
  const issues: CompletionParse['issues'] = [];
  raw.split(/\r?\n/).forEach((text, idx) => {
    const line = idx + 1;
    const trimmed = text.trim();
    if (!trimmed) return;
    const cells = trimmed.split('|').map((c) => c.trim());
    const n = Number.parseInt(cells[0], 10);
    if (!/^\d+$/.test(cells[0] ?? '') || cells.length < 2) {
      issues.push({ line, text: trimmed, reason: 'format' });
      return;
    }
    if (n < 1 || n > batchSize) {
      issues.push({ line, text: trimmed, reason: 'number' });
      return;
    }
    const [
      ,
      pinyin = '',
      meaning = '',
      levelRaw = '',
      sentence = '',
      sentencePinyin = '',
      sentenceTranslation = '',
    ] = cells;
    const level = levelRaw === '' ? null : Number(levelRaw);
    if (level !== null && !(HSK_LEVELS as readonly number[]).includes(level)) {
      issues.push({ line, text: trimmed, reason: 'level' });
      return;
    }
    rows.push({
      n,
      pinyin,
      meaning,
      level: level as HskLevel | null,
      sentence,
      sentencePinyin,
      sentenceTranslation,
      line,
    });
  });
  return { rows, issues };
}

export interface CompletionChange {
  lemmaId: string;
  simplified: string;
  set: Partial<{ pinyin: string; meaningsIt: string[]; hskLevel: HskLevel }>;
  example: { chinese: string; pinyin: string; translationIt: string } | null;
  /** Campi che la risposta offriva ma erano già presenti: non si toccano. */
  kept: string[];
}

/** Piano: solo i campi vuoti della parola; una frase solo se la parola non ne ha, e deve contenere il carattere. */
export function planCompletion(
  rows: readonly CompletionRow[],
  batch: readonly { lemma: Lemma; missing: string[] }[],
): CompletionChange[] {
  const plans: CompletionChange[] = [];
  for (const row of rows) {
    const item = batch[row.n - 1];
    if (!item) continue;
    const { lemma, missing } = item;
    const set: CompletionChange['set'] = {};
    const kept: string[] = [];
    if (row.pinyin) {
      if (missing.includes('pinyin')) set.pinyin = pinyinNormalize(row.pinyin);
      else kept.push('pinyin');
    }
    if (row.meaning) {
      if (missing.includes('meaning')) set.meaningsIt = [row.meaning];
      else kept.push('significato');
    }
    if (row.level !== null) {
      if (missing.includes('level')) set.hskLevel = row.level;
      else kept.push('livello');
    }
    let example: CompletionChange['example'] = null;
    if (row.sentence && row.sentenceTranslation) {
      if (missing.includes('example') && row.sentence.includes(lemma.simplified)) {
        example = {
          chinese: row.sentence,
          pinyin: row.sentencePinyin ? pinyinNormalize(row.sentencePinyin) : '',
          translationIt: row.sentenceTranslation,
        };
      } else kept.push('frase');
    }
    if (Object.keys(set).length || example) {
      plans.push({ lemmaId: lemma.id, simplified: lemma.simplified, set, example, kept });
    }
  }
  return plans;
}
