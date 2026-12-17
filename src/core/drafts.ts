// Bozze: parole incomplete, prompt per l'AI e lettura della risposta nel formato «caratteri;pinyin;tag;traduzione. frase», con anteprima prima di applicare.
import { parsePinyin, pinyinNormalize } from './pinyin';
import { isValidHanzi, cleanHanzi } from './hanzi';
import type { HskLevel, Lemma } from './model';
import { meaningText } from './lemmaText';

/** Perché una parola è una bozza. */
export type DraftReason = 'noMeaning' | 'noPinyin';

export interface Draft {
  lemma: Lemma;
  reasons: DraftReason[];
}

/**
 * Incompleta se manca il significato (italiano) o il pinyin. Il livello HSK non conta: una parola senza livello
 * (nomi propri, parole fuori lista) è completa e sta nella cartella «Senza livello HSK».
 */
export function draftReasons(
  lemma: Pick<Lemma, 'meaningsIt' | 'pinyin' | 'hskState'>,
): DraftReason[] {
  const reasons: DraftReason[] = [];
  if (!lemma.meaningsIt.some((m) => m.trim())) reasons.push('noMeaning');
  if (!lemma.pinyin.trim()) reasons.push('noPinyin');
  return reasons;
}

/** Parole complete senza livello HSK: la cartella «Senza livello HSK». */
export function listWithoutLevel(lemmas: readonly Lemma[]): Lemma[] {
  return lemmas
    .filter((l) => !l.archived && l.hskLevel === null && draftReasons(l).length === 0)
    .sort((a, b) => a.simplified.localeCompare(b.simplified));
}

/** Le bozze: lemmi non archiviati con almeno un motivo, dai più recenti aggiunti. */
export function listDrafts(lemmas: readonly Lemma[]): Draft[] {
  return lemmas
    .filter((l) => !l.archived)
    .map((lemma) => ({ lemma, reasons: draftReasons(lemma) }))
    .filter((d) => d.reasons.length > 0)
    .sort((a, b) => b.lemma.createdAt.localeCompare(a.lemma.createdAt));
}

/** Segnaposto del prompt per le parole e per il livello medio (prompt di impaginazione). */
export const PROMPT_WORDS = '{{words}}';
export const PROMPT_LEVEL = '{{level}}';

/** Una parola per riga, con quello che si conosce già. */
export function wordLine(lemma: Lemma): string {
  const known = [lemma.pinyin || null, meaningText(lemma) || null].filter(Boolean);
  return known.length ? `${lemma.simplified} (${known.join(' — ')})` : lemma.simplified;
}

/** Il prompt con l'elenco al posto di `{{words}}`; se il testo non lo contiene, l'elenco va in fondo. */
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
  const levels = lemmas.map((l) => l.hskLevel).filter((l): l is HskLevel => !!l);
  if (!levels.length) return null;
  return Math.ceil(levels.reduce<number>((a, b) => a + b, 0) / levels.length);
}

// ---------- risposta dell'AI: formato «caratteri;pinyin;tag;traduzione. frase» ----------

export type DraftIssueCode =
  'empty' | 'badFields' | 'noZh' | 'badPinyin' | 'badTag' | 'duplicate';

/** Un problema, con la riga del testo incollato (1 = la prima). */
export interface DraftIssue {
  code: DraftIssueCode;
  line: number;
  /** Dettaglio: il campo, il valore o il numero di campi trovati. */
  detail?: string;
}

export interface DraftItem {
  line: number;
  zh: string;
  /** Pinyin con i toni; vuoto se non è stato dato. */
  py: string;
  /** Livello HSK dal tag «HSK n»; null se vuoto. */
  level: HskLevel | null;
  /** Traduzione in italiano (con le informazioni tra parentesi, come i classificatori); vuota se non data. */
  it: string;
  /** Frase d'esempio in cinese, se c'è. */
  example: string;
}

export interface DraftParse {
  items: DraftItem[];
  issues: DraftIssue[];
}

/** Il formato del prompt. Ogni riga è una parola; le righe vuote separano i paragrafi e si ignorano. */
export function parseDraftLines(raw: string): DraftParse {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const items: DraftItem[] = [];
  const issues: DraftIssue[] = [];
  const seen = new Map<string, number>();
  lines.forEach((text, index) => {
    const line = index + 1;
    if (!text.trim()) return;
    const parts = text.split(';');
    if (parts.length < 4) {
      issues.push({ code: 'badFields', line, detail: String(parts.length) });
      return;
    }
    const zh = cleanHanzi(parts[0]);
    if (!isValidHanzi(zh)) {
      issues.push({ code: 'noZh', line, detail: parts[0].trim() });
      return;
    }
    const py = parts[1].trim();
    if (py && !parsePinyin(py).valid) {
      issues.push({ code: 'badPinyin', line, detail: py });
      return;
    }
    const tagRaw = parts[2].trim();
    const tagMatch = /^hsk\s*([1-9])$/i.exec(tagRaw);
    if (tagRaw && !tagMatch) {
      issues.push({ code: 'badTag', line, detail: tagRaw });
      return;
    }
    // L'ultimo campo è «traduzione. frase»: la frase comincia dopo «. » seguito da caratteri cinesi.
    const rest = parts.slice(3).join(';');
    const sentence = /^(.*?)\.\s+(\p{Script=Han}.*)$/u.exec(rest.trim());
    const it = (sentence ? sentence[1] : rest).trim();
    const example = sentence ? sentence[2].trim() : '';
    if (seen.has(zh)) {
      issues.push({ code: 'duplicate', line, detail: `${zh} (riga ${seen.get(zh)})` });
      return;
    }
    seen.set(zh, line);
    items.push({
      line,
      zh,
      py,
      level: tagMatch ? (Number(tagMatch[1]) as HskLevel) : null,
      it,
      example,
    });
  });
  if (!items.length && !issues.length) issues.push({ code: 'empty', line: 1 });
  return { items, issues };
}

// ---------- anteprima e applicazione ----------

export type DraftField = 'pinyin' | 'meaningsIt' | 'hskLevel' | 'example';

export interface FieldChange {
  field: DraftField;
  from: string;
  to: string;
}

/** Una modifica: una parola nuova da creare, oppure una esistente da completare. */
export interface DraftChange {
  kind: 'create' | 'update';
  lemmaId: string | null;
  zh: string;
  line: number;
  fields: FieldChange[];
  patch: {
    pinyin?: string;
    meaningsIt?: string[];
    /** Livello dal tag; si applica solo se la parola non ne ha uno. */
    hskLevel?: HskLevel;
    example?: string;
  };
}

export interface DraftPlan {
  changes: DraftChange[];
  /** Parole della risposta già uguali a quelle dell'archivio. */
  unchanged: number;
}

/**
 * Confronta la risposta con l'archivio e dice che cosa cambierebbe. Un campo vuoto nella risposta non
 * cancella nulla. Una parola non in archivio diventa una parola nuova.
 */
export function planDraftChanges(
  items: readonly DraftItem[],
  lemmas: readonly Lemma[],
): DraftPlan {
  const byZh = new Map<string, Lemma>();
  for (const l of lemmas) {
    if (l.archived) continue;
    // Se ci sono più parole con gli stessi caratteri, si completa la prima incompleta.
    const cur = byZh.get(l.simplified);
    if (!cur || (draftReasons(l).length > 0 && draftReasons(cur).length === 0))
      byZh.set(l.simplified, l);
  }
  const changes: DraftChange[] = [];
  let unchanged = 0;
  for (const item of items) {
    const lemma = byZh.get(item.zh);
    const fields: FieldChange[] = [];
    const patch: DraftChange['patch'] = {};
    if (item.py) {
      const py = pinyinNormalize(item.py);
      if (!lemma || py !== lemma.pinyin) {
        fields.push({ field: 'pinyin', from: lemma?.pinyin ?? '', to: py });
        patch.pinyin = py;
      }
    }
    if (item.it && (!lemma || !lemma.meaningsIt.includes(item.it))) {
      fields.push({
        field: 'meaningsIt',
        from: lemma?.meaningsIt.join('; ') ?? '',
        to: item.it,
      });
      patch.meaningsIt = [item.it];
    }
    if (item.level && (!lemma || lemma.hskLevel === null)) {
      fields.push({
        field: 'hskLevel',
        from: lemma?.hskLevel ? `HSK ${lemma.hskLevel}` : '',
        to: `HSK ${item.level}`,
      });
      patch.hskLevel = item.level;
    }
    if (item.example) {
      fields.push({ field: 'example', from: '', to: item.example });
      patch.example = item.example;
    }
    if (!lemma) {
      changes.push({
        kind: 'create',
        lemmaId: null,
        zh: item.zh,
        line: item.line,
        fields,
        patch,
      });
    } else if (fields.length) {
      changes.push({
        kind: 'update',
        lemmaId: lemma.id,
        zh: item.zh,
        line: item.line,
        fields,
        patch,
      });
    } else {
      unchanged++;
    }
  }
  return { changes, unchanged };
}
