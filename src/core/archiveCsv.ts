// Formato CSV dell'archivio: intestazioni fisse, conversione lemma → riga e piano di import con deduplica.
import { toCsv } from './csv';
import { cleanLemmaInput, validateLemmaInput } from './lemmaValidation';
import { HSK_LEVELS, PARTS_OF_SPEECH, normalizeTagName } from './model';
import type { HskLevel, Lemma, LemmaInput, PartOfSpeech } from './model';
import { pinyinNormalize, pinyinToNumeric } from './pinyin';
import { UUID_RE } from './id';

export const CSV_HEADERS = [
  'id',
  'simplified',
  'pinyin',
  'pinyin_numeric',
  'meanings_it',
  'meanings_en',
  'part_of_speech',
  'hsk_level',
  'notes',
  'category',
  'tags',
  'archived',
  'created_at',
  'updated_at',
] as const;

/** Separatore per i campi con più valori (significati, tag). */
export const LIST_SEPARATOR = ' | ';

export interface LemmaWithRelations {
  lemma: Lemma;
  categoryName: string | null;
  tagNames: string[];
}

export function lemmaToCsvRow({
  lemma,
  categoryName,
  tagNames,
}: LemmaWithRelations): string[] {
  return [
    lemma.id,
    lemma.simplified,
    lemma.pinyin,
    lemma.pinyinNumeric,
    lemma.meaningsIt.join(LIST_SEPARATOR),
    lemma.meaningsEn.join(LIST_SEPARATOR),
    lemma.partOfSpeech ?? '',
    lemma.hskLevel === null ? '' : String(lemma.hskLevel),
    lemma.notes,
    categoryName ?? '',
    tagNames.join(LIST_SEPARATOR),
    lemma.archived ? 'true' : 'false',
    lemma.createdAt,
    lemma.updatedAt,
  ];
}

export function archiveToCsv(items: LemmaWithRelations[]): string {
  return toCsv(CSV_HEADERS, items.map(lemmaToCsvRow));
}

// ---------- Import ----------

export type ImportOutcome = 'new' | 'update' | 'skip';

export type ImportReason =
  | 'newLemma'
  | 'matchedById'
  | 'matchedByForm'
  | 'unchanged'
  | 'duplicateInFile'
  | 'invalidSimplified'
  | 'invalidPinyin'
  | 'missingMeaning'
  | 'invalidHsk'
  | 'invalidPartOfSpeech'
  | 'invalidId';

export interface ImportRowPlan {
  /** Numero di riga nel file (l'intestazione è la riga 1). */
  line: number;
  outcome: ImportOutcome;
  reason: ImportReason;
  /** Id del lemma creato o aggiornato (vuoto se scartato). */
  lemmaId: string;
  simplified: string;
  pinyin: string;
  input?: LemmaInput & { categoryName: string | null; archived: boolean | null };
}

export interface ImportPlan {
  /** Colonne obbligatorie mancanti (se presenti, il file non è importabile). */
  missingColumns: string[];
  rows: ImportRowPlan[];
  counts: Record<ImportOutcome, number>;
}

const REQUIRED = ['simplified', 'pinyin', 'meanings_it'] as const;

function splitList(value: string): string[] {
  return value
    .split('|')
    .map((x) => x.trim())
    .filter(Boolean);
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/**
 * Prepara l'import senza modificare nulla: classifica ogni riga come nuova, aggiornata o scartata.
 * Deduplica per id stabile; se l'id manca o è sconosciuto, per caratteri + pinyin normalizzato.
 * `newId` genera gli id per i lemmi nuovi senza id nel file.
 */
export function planCsvImport(
  rows: string[][],
  existing: LemmaWithRelations[],
  newId: () => string,
): ImportPlan {
  const counts: Record<ImportOutcome, number> = { new: 0, update: 0, skip: 0 };
  const [header = [], ...data] = rows;
  const cols = header.map((h) => h.trim().toLowerCase());
  const missingColumns = REQUIRED.filter((c) => !cols.includes(c));
  if (missingColumns.length) return { missingColumns, rows: [], counts };

  const get = (r: string[], name: string) => {
    const i = cols.indexOf(name);
    return i >= 0 ? (r[i] ?? '').trim() : '';
  };

  const byId = new Map(existing.map((e) => [e.lemma.id, e]));
  const formKey = (simplified: string, numeric: string) =>
    `${simplified}|${numeric.toLowerCase()}`;
  const byForm = new Map(
    existing.map((e) => [formKey(e.lemma.simplified, e.lemma.pinyinNumeric), e]),
  );
  const seen = new Set<string>();

  const plan: ImportRowPlan[] = data.map((r, i) => {
    const line = i + 2;
    const rawId = get(r, 'id');
    const hskRaw = get(r, 'hsk_level');
    const posRaw = get(r, 'part_of_speech').toLowerCase();
    const archivedRaw = get(r, 'archived').toLowerCase();
    const input = {
      ...cleanLemmaInput({
        simplified: get(r, 'simplified'),
        pinyin: get(r, 'pinyin'),
        meaningsIt: splitList(get(r, 'meanings_it')),
        meaningsEn: splitList(get(r, 'meanings_en')),
        partOfSpeech: (posRaw || null) as PartOfSpeech | null,
        hskLevel: hskRaw ? (Number(hskRaw) as HskLevel) : null,
        notes: get(r, 'notes'),
        categoryId: null,
        tags: splitList(get(r, 'tags')),
      }),
      categoryName: get(r, 'category') || null,
      archived: archivedRaw
        ? ['true', '1', 'sì', 'si', 'yes'].includes(archivedRaw)
        : null,
    };
    const pinyin = pinyinNormalize(input.pinyin);
    const base = { line, simplified: input.simplified, pinyin };
    const skip = (reason: ImportReason): ImportRowPlan => {
      counts.skip++;
      return { ...base, outcome: 'skip', reason, lemmaId: '' };
    };

    const errors = validateLemmaInput(input);
    if (errors.simplified) return skip('invalidSimplified');
    if (errors.pinyin) return skip('invalidPinyin');
    if (errors.meaningsIt) return skip('missingMeaning');
    if (hskRaw && !(HSK_LEVELS as readonly number[]).includes(Number(hskRaw)))
      return skip('invalidHsk');
    if (posRaw && !(PARTS_OF_SPEECH as readonly string[]).includes(posRaw)) {
      return skip('invalidPartOfSpeech');
    }
    if (rawId && !UUID_RE.test(rawId)) return skip('invalidId');

    const numeric = pinyinToNumeric(input.pinyin);
    const key = formKey(input.simplified, numeric);
    const match = (rawId && byId.get(rawId)) || byForm.get(key);
    const targetId = match?.lemma.id ?? (rawId || newId());
    if (seen.has(targetId) || seen.has(key)) return skip('duplicateInFile');
    seen.add(targetId);
    seen.add(key);

    if (!match) {
      counts.new++;
      return { ...base, outcome: 'new', reason: 'newLemma', lemmaId: targetId, input };
    }
    const l = match.lemma;
    const unchanged =
      l.simplified === input.simplified &&
      l.pinyin === pinyin &&
      sameList(l.meaningsIt, input.meaningsIt) &&
      sameList(l.meaningsEn, input.meaningsEn) &&
      l.partOfSpeech === input.partOfSpeech &&
      l.hskLevel === input.hskLevel &&
      l.notes === input.notes &&
      (match.categoryName ?? null) === input.categoryName &&
      sameList([...match.tagNames].sort(), input.tags.map(normalizeTagName).sort()) &&
      (input.archived === null || input.archived === l.archived);
    if (unchanged) return { ...skip('unchanged'), lemmaId: l.id };
    counts.update++;
    return {
      ...base,
      outcome: 'update',
      reason: rawId && byId.has(rawId) ? 'matchedById' : 'matchedByForm',
      lemmaId: l.id,
      input,
    };
  });

  return { missingColumns: [], rows: plan, counts };
}

export const REPORT_HEADERS = [
  'line',
  'outcome',
  'reason',
  'lemma_id',
  'simplified',
  'pinyin',
];

export function importReportCsv(plan: ImportPlan): string {
  return toCsv(
    REPORT_HEADERS,
    plan.rows.map((r) => [
      String(r.line),
      r.outcome,
      r.reason,
      r.lemmaId,
      r.simplified,
      r.pinyin,
    ]),
  );
}
