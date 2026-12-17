// Import del backup JSON di Hanzi SRS (la vecchia app): lettura, verifica e piano di import puri, senza database né rete.
import { cleanHanzi, containsHanzi, isValidHanzi } from './hanzi';
import { normalizeTagName } from './model';
import type {
  Competency,
  Example,
  Lemma,
  MemoryPhase,
  Rating,
  ReviewRecord,
  SrsState,
} from './model';
import { parsePinyin, pinyinNormalize, pinyinPlain, pinyinToNumeric } from './pinyin';

/** Prefisso di ogni legacyId: dice da quale app arriva l'elemento. */
export const LEGACY_PREFIX = 'hanzisrs';
/** Versione dei parametri salvata negli stati importati: sono stati calcolati dalla vecchia app, non da ts-fsrs. */
export const LEGACY_PARAMS_VERSION = 'hanzi-srs-legacy-1';
/** Tag dato ai lemmi importati senza pinyin o senza traduzione. */
export const INCOMPLETE_TAG = 'da-completare';
/** Valori di `k` del log che si sanno interpretare: «s» è il ripasso normale della scheda. */
export const KNOWN_LOG_KINDS = ['s'] as const;
/** Sezioni del backup che per decisione dell'utente non si migrano. */
export const NOT_MIGRATED_SECTIONS = [
  'notes',
  'writes',
  'prompts',
  'sents',
  'del',
] as const;
/** Chiavi di `set` usate dall'import (le altre finiscono nel riepilogo come non migrate). */
export const IMPORTED_SETTING_KEYS = ['ret', 'rate'] as const;
/** Chiave della tabella settings dove si conservano `ret` e `rate` (registrati, non applicati). */
export const SETTING_LEGACY_SETTINGS = 'import.hanziSrs.settings';

const DAY_MS = 86_400_000;
/** Istanti accettati: dal 2000 al 2100, in millisecondi. Fuori da qui il valore non è interpretabile. */
const MIN_MS = Date.UTC(2000, 0, 1);
const MAX_MS = Date.UTC(2100, 0, 1);

// ---------- Struttura del backup (campi reali della vecchia app) ----------

export interface LegacyDictEntry {
  id: string;
  it: string;
  py: string;
  zh: string;
  cat: string;
  tit: string;
  ts: unknown;
}

export interface LegacyCard {
  id: string;
  zh: string;
  py: string;
  it: string;
  src: string;
  cats: string[];
  exIt: string;
  exPy: string;
  tags: string[];
  added: unknown;
  dictId: string | null;
}

export interface LegacyLogEntry {
  id: string;
  t: unknown;
  g: unknown;
  k: unknown;
  n: unknown;
  ms: unknown;
  ok: unknown;
}

export interface HanziSrsBackup {
  dict: LegacyDictEntry[];
  cards: LegacyCard[];
  srs: Record<string, Record<string, unknown>>;
  log: LegacyLogEntry[];
  set: Record<string, unknown>;
  /** Numero di elementi per ogni sezione non migrata. */
  skippedSections: Record<string, number>;
  /** Elementi illeggibili (non oggetti o senza id), per sezione. */
  malformed: { dict: number; cards: number; log: number };
}

export type ParseError =
  | { code: 'notJson' }
  | { code: 'notObject' }
  | { code: 'hanziStudioBackup' }
  | { code: 'missingKeys'; keys: string[] }
  | { code: 'wrongType'; keys: string[] };

export type ParseResult =
  { ok: true; backup: HanziSrsBackup } | { ok: false; error: ParseError };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(str).filter(Boolean) : str(v) ? [str(v)] : [];

/** Legge e verifica il file: le quattro chiavi principali devono esserci e avere il tipo giusto. */
export function parseHanziSrsBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, error: { code: 'notJson' } };
  }
  if (!isObject(raw)) return { ok: false, error: { code: 'notObject' } };
  if (raw.format === 'hanzi-studio-archive')
    return { ok: false, error: { code: 'hanziStudioBackup' } };

  const required = ['dict', 'cards', 'srs', 'log'] as const;
  const missing = required.filter((k) => !(k in raw));
  if (missing.length) return { ok: false, error: { code: 'missingKeys', keys: missing } };
  const wrong = [
    ...(['dict', 'cards', 'log'] as const).filter((k) => !Array.isArray(raw[k])),
    ...(isObject(raw.srs) ? [] : ['srs']),
    ...('set' in raw && !isObject(raw.set) ? ['set'] : []),
  ];
  if (wrong.length) return { ok: false, error: { code: 'wrongType', keys: wrong } };

  const malformed = { dict: 0, cards: 0, log: 0 };
  const dict: LegacyDictEntry[] = [];
  for (const d of raw.dict as unknown[]) {
    if (!isObject(d) || !str(d.id)) {
      malformed.dict += 1;
      continue;
    }
    dict.push({
      id: str(d.id),
      it: str(d.it),
      py: str(d.py),
      zh: str(d.zh),
      cat: str(d.cat),
      tit: str(d.tit),
      ts: d.ts,
    });
  }
  const cards: LegacyCard[] = [];
  for (const c of raw.cards as unknown[]) {
    if (!isObject(c) || !str(c.id)) {
      malformed.cards += 1;
      continue;
    }
    cards.push({
      id: str(c.id),
      zh: str(c.zh),
      py: str(c.py),
      it: str(c.it),
      src: str(c.src),
      cats: strList(c.cats),
      exIt: str(c.exIt),
      exPy: str(c.exPy),
      tags: strList(c.tags),
      added: c.added,
      dictId: str(c.dictId) || null,
    });
  }
  const log: LegacyLogEntry[] = [];
  for (const e of raw.log as unknown[]) {
    if (!isObject(e) || !str(e.id)) {
      malformed.log += 1;
      continue;
    }
    log.push({ id: str(e.id), t: e.t, g: e.g, k: e.k, n: e.n, ms: e.ms, ok: e.ok });
  }
  const srs: Record<string, Record<string, unknown>> = {};
  for (const [key, value] of Object.entries(raw.srs as Record<string, unknown>)) {
    srs[key] = isObject(value) ? value : {};
  }
  const skippedSections: Record<string, number> = {};
  for (const key of NOT_MIGRATED_SECTIONS) {
    const v = raw[key];
    skippedSections[key] = Array.isArray(v)
      ? v.length
      : isObject(v)
        ? Object.keys(v).length
        : 0;
  }
  return {
    ok: true,
    backup: {
      dict,
      cards,
      srs,
      log,
      set: isObject(raw.set) ? raw.set : {},
      skippedSections,
      malformed,
    },
  };
}

// ---------- Conversione dei singoli valori ----------

/** Istante in millisecondi (numero o stringa di cifre) → ISO; null se assente o non plausibile. */
export function legacyTime(v: unknown): string | null {
  const n =
    typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? +v : NaN;
  if (!Number.isFinite(n) || n < MIN_MS || n > MAX_MS) return null;
  return new Date(n).toISOString();
}

const num = (v: unknown): number =>
  typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;

export type SrsField = 'D' | 'S' | 'due' | 'last' | 'reps' | 'lapses';

export type SrsConversion =
  | {
      ok: true;
      fields: Pick<
        SrsState,
        | 'due'
        | 'stability'
        | 'difficulty'
        | 'reps'
        | 'lapses'
        | 'state'
        | 'lastReview'
        | 'learningSteps'
        | 'scheduledDays'
        | 'elapsedDays'
      > & { firstReview: string | null };
    }
  | { ok: false; reason: 'neverReviewed' }
  | { ok: false; reason: 'invalid'; field: SrsField; value: unknown };

/**
 * Converte uno stato della vecchia app nei campi di ts-fsrs.
 * - D (difficoltà) → difficulty, deve stare in [1, 10] come in FSRS.
 * - S (stabilità, giorni) → stability, maggiore di zero.
 * - due, last (millisecondi) → due, last_review; la scadenza non può precedere l'ultimo ripasso.
 * - reps, lapses → interi non negativi; reps = 0 vuol dire mai ripassata: resta nuova.
 * - state = 2 (Review): la vecchia app non salva la fase; senza passi di apprendimento, FSRS ricalcola da S e D.
 * - scheduled_days = giorni tra last e due; elapsed_days non è nel backup e vale 0 (ts-fsrs lo ricalcola).
 * - first → data della prima risposta (serve al limite dei nuovi lemmi). lg, u, cons, eerr non hanno
 *   un equivalente: restano solo nell'evento di import.
 * Un valore non interpretabile con certezza non viene inventato: la conversione fallisce e dice quale campo.
 */
export function convertSrsEntry(raw: Record<string, unknown>): SrsConversion {
  const reps = num(raw.reps);
  if (!Number.isInteger(reps) || reps < 0)
    return { ok: false, reason: 'invalid', field: 'reps', value: raw.reps };
  if (reps === 0) return { ok: false, reason: 'neverReviewed' };
  const lapses = num(raw.lapses);
  if (!Number.isInteger(lapses) || lapses < 0)
    return { ok: false, reason: 'invalid', field: 'lapses', value: raw.lapses };
  const difficulty = num(raw.D);
  if (!Number.isFinite(difficulty) || difficulty < 1 || difficulty > 10)
    return { ok: false, reason: 'invalid', field: 'D', value: raw.D };
  const stability = num(raw.S);
  if (!Number.isFinite(stability) || stability <= 0 || stability > 36_500)
    return { ok: false, reason: 'invalid', field: 'S', value: raw.S };
  const due = legacyTime(raw.due);
  if (!due) return { ok: false, reason: 'invalid', field: 'due', value: raw.due };
  const last = legacyTime(raw.last);
  if (!last || last > due)
    return { ok: false, reason: 'invalid', field: 'last', value: raw.last };
  const scheduledDays = Math.max(
    0,
    Math.round((Date.parse(due) - Date.parse(last)) / DAY_MS),
  );
  return {
    ok: true,
    fields: {
      due,
      stability,
      difficulty,
      reps,
      lapses,
      state: 2 as MemoryPhase,
      lastReview: last,
      learningSteps: 0,
      scheduledDays,
      elapsedDays: 0,
      firstReview: legacyTime(raw.first),
    },
  };
}

/** Voto del log → valutazione 1–4. Solo gli interi 1, 2, 3, 4 sono certi; il resto non si interpreta. */
export function legacyRating(g: unknown): Rating | null {
  const n = num(g);
  return n === 1 || n === 2 || n === 3 || n === 4 ? n : null;
}

/** Esito `ok` del log come booleano, se lo è davvero. */
function legacyOk(ok: unknown): boolean | null {
  if (ok === true || ok === 1 || ok === '1' || ok === 'true') return true;
  if (ok === false || ok === 0 || ok === '0' || ok === 'false') return false;
  return null;
}

// ---------- Competenza usata dalla vecchia app ----------

export type CompetencyReason =
  'facesFrontHanzi' | 'facesFrontMeaning' | 'facesMissing' | 'facesAmbiguous';

const FACE_ALIASES: Record<string, 'zh' | 'py' | 'it'> = {
  zh: 'zh',
  hanzi: 'zh',
  cn: 'zh',
  char: 'zh',
  chars: 'zh',
  characters: 'zh',
  py: 'py',
  pinyin: 'py',
  it: 'it',
  ita: 'it',
  meaning: 'it',
  tr: 'it',
};

function faceNames(v: unknown): string[] {
  return strList(v).map((s) => FACE_ALIASES[s.toLowerCase()] ?? `?${s}`);
}

/** Lati mostrati come domanda, per ogni direzione configurata in `faces`. */
function frontsOf(faces: unknown): string[][] {
  if (typeof faces === 'string') return [faceNames(faces)];
  if (Array.isArray(faces)) {
    if (faces.every((f) => typeof f === 'string')) return [faceNames(faces[0])];
    return faces.flatMap((f) => (isObject(f) ? frontsOf(f) : []));
  }
  if (isObject(faces)) {
    for (const key of ['front', 'f', 'q', 'question']) {
      if (key in faces) return [faceNames(faces[key])];
    }
  }
  return [];
}

/**
 * Deduce dalla configurazione `faces` quale competenza allenava la vecchia app (una sola scheda per voce):
 * domanda con i caratteri → riconoscimento; domanda con il significato → recupero.
 * Più direzioni diverse, lati sconosciuti o `faces` assente → nessuna deduzione: decide l'utente nell'anteprima.
 */
export function inferCompetency(set: Record<string, unknown>): {
  competency: Competency | null;
  reason: CompetencyReason;
} {
  if (!('faces' in set)) return { competency: null, reason: 'facesMissing' };
  const fronts = frontsOf(set.faces).filter((f) => f.length > 0);
  const kinds = new Set(
    fronts.map((f) =>
      f.every((x) => x === 'zh' || x === 'py') && f.includes('zh')
        ? 'zh'
        : f.length === 1 && f[0] === 'it'
          ? 'it'
          : 'other',
    ),
  );
  if (kinds.size === 1 && kinds.has('zh'))
    return { competency: 'recognition', reason: 'facesFrontHanzi' };
  if (kinds.size === 1 && kinds.has('it'))
    return { competency: 'recall', reason: 'facesFrontMeaning' };
  return { competency: null, reason: 'facesAmbiguous' };
}

// ---------- Piano di import ----------

export type IssueKind =
  | 'missingTranslation'
  | 'missingPinyin'
  | 'invalidPinyin'
  | 'invalidSimplified'
  | 'duplicateInFile'
  | 'cardMissingDict'
  | 'cardOfText'
  | 'extraCard'
  | 'exampleWithoutChinese'
  | 'phraseWithoutLemma'
  | 'srsDKey'
  | 'srsUnknownCard'
  | 'srsInvalid'
  | 'srsOfPhrase'
  | 'srsConflict'
  | 'srsNoCompetency'
  | 'reviewUnknownCard'
  | 'reviewOfPhrase'
  | 'reviewInvalidGrade'
  | 'reviewInvalidTime'
  | 'reviewOkMismatch'
  | 'reviewNoCompetency'
  | 'unknownKind';

export interface ImportIssue {
  kind: IssueKind;
  /** Id originale dell'elemento (o il valore sconosciuto, per `unknownKind`). */
  legacyId: string;
  zh?: string;
  py?: string;
  /** Campo o valore che ha causato il problema, o il numero di occorrenze. */
  detail?: string;
}

export interface PlannedLemma {
  lemma: Lemma;
  tags: string[];
  /** Nome della categoria da collegare (creata se manca); null se la scheda non ne ha. */
  categoryName: string | null;
  incomplete: boolean;
}

export interface PlannedState {
  state: SrsState;
  /** Valori originali, salvati nell'evento di import per la tracciabilità. */
  raw: Record<string, unknown>;
}

export interface ImportCounts {
  lemmasNew: number;
  lemmasExisting: number;
  lemmasMatchedByForm: number;
  lemmasIncomplete: number;
  examplesNew: number;
  examplesExisting: number;
  statesNew: number;
  statesExisting: number;
  reviewsNew: number;
  reviewsExisting: number;
  longTexts: number;
  phrases: number;
}

export interface HanziSrsPlan {
  lemmas: PlannedLemma[];
  examples: Example[];
  states: PlannedState[];
  reviews: ReviewRecord[];
  counts: ImportCounts;
  issues: ImportIssue[];
  /** Quante volte compare ogni valore di `k` e di `g` nel log. */
  kinds: Record<string, number>;
  grades: Record<string, number>;
  competency: {
    inferred: Competency | null;
    reason: CompetencyReason;
    used: Competency | null;
  };
  /** `ret` e `rate`, registrati nelle impostazioni ma non applicati (vedi docs/migrazione-hanzi-srs.md). */
  settings: Record<string, unknown>;
  /** Tema da applicare, se la vecchia app ne aveva uno con un equivalente. */
  theme: 'light' | 'dark' | 'system' | null;
  notMigrated: {
    sections: Record<string, number>;
    settingKeys: string[];
    malformed: number;
  };
}

/** Quello che c'è già nell'archivio: serve a non duplicare nulla a una seconda importazione. */
export interface ExistingArchive {
  lemmas: Pick<Lemma, 'id' | 'simplified' | 'pinyinNumeric' | 'legacyId' | 'archived'>[];
  exampleLegacyIds: ReadonlySet<string>;
  states: Pick<SrsState, 'lemmaId' | 'competency' | 'legacyId'>[];
  reviewLegacyIds: ReadonlySet<string>;
}

export interface PlanOptions {
  /** Competenza a cui assegnare stati e ripassi; null = non importarli. Predefinita: quella dedotta. */
  competency?: Competency | null;
  now: Date;
  newId: () => string;
}

export const legacyIds = {
  dict: (id: string) => `${LEGACY_PREFIX}:dict:${id}`,
  card: (id: string) => `${LEGACY_PREFIX}:card:${id}`,
  cardExample: (id: string) => `${LEGACY_PREFIX}:card:${id}:ex`,
  srs: (cardId: string) => `${LEGACY_PREFIX}:srs:${cardId}`,
  log: (cardId: string, t: unknown, k: unknown, nth: number) =>
    `${LEGACY_PREFIX}:log:${cardId}:${str(t)}:${str(k)}${nth ? `:${nth}` : ''}`,
};

const isPhrase = (d: LegacyDictEntry) => d.cat.toLowerCase() === 'frasi';
const isText = (d: LegacyDictEntry) => d.cat.toLowerCase() === 'testi';

function themeFrom(set: Record<string, unknown>): HanziSrsPlan['theme'] {
  const v = str(set.theme).toLowerCase();
  if (v === 'light' || v === 'chiaro') return 'light';
  if (v === 'dark' || v === 'scuro') return 'dark';
  if (v === 'system' || v === 'auto' || v === 'sistema') return 'system';
  if (set.dark === true) return 'dark';
  if (set.dark === false) return 'light';
  return null;
}

/**
 * Costruisce tutto ciò che verrebbe scritto, senza scrivere. Regole (dettagli in docs/migrazione-hanzi-srs.md):
 * - voce «Vocaboli» del dizionario → un lemma, arricchito dalla sua scheda (stessa dictId);
 * - scheda senza voce nel dizionario → un lemma con i dati della scheda;
 * - voce «Frasi» → una frase d'esempio collegata ai lemmi che contiene; «Testi» → contati, non importati;
 * - exIt/exPy di una scheda → frase d'esempio del lemma;
 * - srs[idScheda] → stato della competenza scelta; log → storico delle risposte.
 * Deduplica: legacyId; per i lemmi anche caratteri + pinyin numerico (come l'import CSV).
 */
export function planHanziSrsImport(
  backup: HanziSrsBackup,
  existing: ExistingArchive,
  options: PlanOptions,
): HanziSrsPlan {
  const nowIso = options.now.toISOString();
  const inferred = inferCompetency(backup.set);
  const competency =
    options.competency === undefined ? inferred.competency : options.competency;
  const issues: ImportIssue[] = [];
  const counts: ImportCounts = {
    lemmasNew: 0,
    lemmasExisting: 0,
    lemmasMatchedByForm: 0,
    lemmasIncomplete: 0,
    examplesNew: 0,
    examplesExisting: 0,
    statesNew: 0,
    statesExisting: 0,
    reviewsNew: 0,
    reviewsExisting: 0,
    longTexts: 0,
    phrases: 0,
  };

  const existingByLegacy = new Map<string, string>();
  const existingByForm = new Map<string, string>();
  for (const l of existing.lemmas) {
    if (l.legacyId) existingByLegacy.set(l.legacyId, l.id);
    if (l.pinyinNumeric) existingByForm.set(`${l.simplified}|${l.pinyinNumeric}`, l.id);
  }

  const dictById = new Map(backup.dict.map((d) => [d.id, d]));
  const cardsByDict = new Map<string, LegacyCard[]>();
  for (const c of backup.cards) {
    if (!c.dictId) continue;
    const list = cardsByDict.get(c.dictId);
    if (list) list.push(c);
    else cardsByDict.set(c.dictId, [c]);
  }

  const lemmas: PlannedLemma[] = [];
  const examples: Example[] = [];
  /** Id del lemma (nuovo o esistente) per ogni scheda; assente per le schede di frasi e testi. */
  const lemmaOfCard = new Map<string, string>();
  /** Forma del lemma (per i messaggi) per ogni id di lemma. */
  const formOf = new Map<string, { zh: string; py: string }>();
  /** Lemmi del file per forma: un secondo lemma uguale nel file si unisce al primo. */
  const plannedByForm = new Map<string, string>();
  const plannedById = new Map<string, PlannedLemma>();

  const addExample = (
    legacyId: string,
    lemmaIds: string[],
    chinese: string,
    pinyin: string,
    translationIt: string,
  ) => {
    if (existing.exampleLegacyIds.has(legacyId)) {
      counts.examplesExisting += 1;
      return;
    }
    examples.push({
      id: options.newId(),
      lemmaIds: [...new Set(lemmaIds)],
      chinese,
      pinyin: pinyin && parsePinyin(pinyin).valid ? pinyinNormalize(pinyin) : pinyin,
      translationIt,
      createdAt: nowIso,
      legacyId,
    });
    counts.examplesNew += 1;
  };

  /** Crea (o ritrova) il lemma di una voce o di una scheda e restituisce il suo id, oppure null se scartato. */
  const lemmaFor = (
    legacyId: string,
    zhRaw: string,
    pyRaw: string,
    it: string,
    card: LegacyCard | null,
    createdAtRaw: unknown,
    notes: string[],
  ): string | null => {
    const knownId = existingByLegacy.get(legacyId);
    if (knownId) {
      counts.lemmasExisting += 1;
      formOf.set(knownId, { zh: zhRaw, py: pyRaw });
      return knownId;
    }
    const simplified = cleanHanzi(zhRaw);
    if (!isValidHanzi(simplified)) {
      issues.push({ kind: 'invalidSimplified', legacyId, zh: zhRaw, py: pyRaw });
      return null;
    }
    const pinyinOk = !!pyRaw && parsePinyin(pyRaw).valid;
    const formKey = pinyinOk ? `${simplified}|${pinyinToNumeric(pyRaw)}` : null;
    if (formKey) {
      const sameForm = existingByForm.get(formKey);
      if (sameForm) {
        counts.lemmasMatchedByForm += 1;
        formOf.set(sameForm, { zh: simplified, py: pyRaw });
        return sameForm;
      }
      const inFile = plannedByForm.get(formKey);
      if (inFile) {
        issues.push({ kind: 'duplicateInFile', legacyId, zh: simplified, py: pyRaw });
        const target = plannedById.get(inFile);
        if (target && card) {
          target.tags = [
            ...new Set([...target.tags, ...card.tags.map(normalizeTagName)]),
          ];
        }
        return inFile;
      }
    }
    const tags = (card?.tags ?? []).map(normalizeTagName).filter(Boolean);
    const cats = card?.cats ?? [];
    // Un lemma ha una sola categoria: la prima; le altre diventano tag.
    for (const extra of cats.slice(1)) tags.push(normalizeTagName(extra));
    if (!pyRaw) issues.push({ kind: 'missingPinyin', legacyId, zh: simplified });
    else if (!pinyinOk)
      issues.push({ kind: 'invalidPinyin', legacyId, zh: simplified, py: pyRaw });
    if (!it)
      issues.push({ kind: 'missingTranslation', legacyId, zh: simplified, py: pyRaw });
    const incomplete = !pinyinOk || !it;
    if (incomplete) {
      tags.push(INCOMPLETE_TAG);
      counts.lemmasIncomplete += 1;
      if (pyRaw && !pinyinOk) notes.push(`Pinyin originale: ${pyRaw}`);
    }
    const pinyin = pinyinOk ? pyRaw : '';
    const lemma: Lemma = {
      id: options.newId(),
      simplified,
      pinyin: pinyinOk ? pinyinNormalize(pinyin) : '',
      pinyinNumeric: pinyinOk ? pinyinToNumeric(pinyin) : '',
      pinyinPlain: pinyinOk ? pinyinPlain(pinyin) : '',
      meaningsIt: it ? [it] : [],
      meaningsEn: [],
      partOfSpeech: null,
      hskLevel: null,
      notes: notes.join('\n'),
      categoryId: null,
      createdAt: legacyTime(createdAtRaw) ?? nowIso,
      updatedAt: nowIso,
      archived: false,
      legacyId,
    };
    const planned: PlannedLemma = {
      lemma,
      tags: [...new Set(tags)],
      categoryName: cats[0] ?? null,
      incomplete,
    };
    lemmas.push(planned);
    plannedById.set(lemma.id, planned);
    if (formKey) plannedByForm.set(formKey, lemma.id);
    formOf.set(lemma.id, { zh: simplified, py: lemma.pinyin });
    counts.lemmasNew += 1;
    return lemma.id;
  };

  const cardExample = (card: LegacyCard, lemmaId: string) => {
    if (!card.exIt && !card.exPy) return;
    // Il backup ha solo exIt ed exPy: se exPy contiene caratteri cinesi è la frase, altrimenti è il pinyin.
    const chineseInPy = containsHanzi(card.exPy);
    if (!chineseInPy) {
      issues.push({
        kind: 'exampleWithoutChinese',
        legacyId: card.id,
        zh: card.zh,
        py: card.py,
        detail: card.exPy,
      });
    }
    addExample(
      legacyIds.cardExample(card.id),
      [lemmaId],
      chineseInPy ? card.exPy : '',
      chineseInPy ? '' : card.exPy,
      card.exIt,
    );
  };

  // 1. Voci del dizionario: Vocaboli → lemmi (con le loro schede). Frasi e Testi dopo.
  for (const d of backup.dict) {
    if (isText(d)) {
      counts.longTexts += 1;
      for (const c of cardsByDict.get(d.id) ?? []) {
        issues.push({ kind: 'cardOfText', legacyId: c.id, zh: c.zh, py: c.py });
      }
      continue;
    }
    if (isPhrase(d)) continue;
    const [card, ...extra] = cardsByDict.get(d.id) ?? [];
    const notes = [
      ...(card?.src ? [`Fonte: ${card.src}`] : []),
      ...(d.tit ? [`Testo: ${d.tit}`] : []),
    ];
    const lemmaId = lemmaFor(
      legacyIds.dict(d.id),
      d.zh || card?.zh || '',
      d.py || card?.py || '',
      d.it || card?.it || '',
      card ?? null,
      card?.added ?? d.ts,
      notes,
    );
    if (!lemmaId) continue;
    for (const c of [card, ...extra]) {
      if (!c) continue;
      lemmaOfCard.set(c.id, lemmaId);
      cardExample(c, lemmaId);
    }
    for (const c of extra) {
      issues.push({
        kind: 'extraCard',
        legacyId: c.id,
        zh: c.zh,
        py: c.py,
        detail: d.id,
      });
    }
  }

  // 2. Schede senza voce nel dizionario (o con una voce che non c'è più).
  for (const c of backup.cards) {
    if (lemmaOfCard.has(c.id)) continue;
    const d = c.dictId ? dictById.get(c.dictId) : undefined;
    if (d && (isPhrase(d) || isText(d))) continue;
    if (c.dictId && !d) {
      issues.push({
        kind: 'cardMissingDict',
        legacyId: c.id,
        zh: c.zh,
        py: c.py,
        detail: c.dictId,
      });
    }
    const lemmaId = lemmaFor(
      legacyIds.card(c.id),
      c.zh,
      c.py,
      c.it,
      c,
      c.added,
      c.src ? [`Fonte: ${c.src}`] : [],
    );
    if (!lemmaId) continue;
    lemmaOfCard.set(c.id, lemmaId);
    cardExample(c, lemmaId);
  }

  // 3. Frasi del dizionario → frasi d'esempio collegate ai lemmi che contengono.
  const linkable = [
    ...existing.lemmas
      .filter((l) => !l.archived)
      .map((l) => ({ id: l.id, zh: l.simplified })),
    ...lemmas.map((p) => ({ id: p.lemma.id, zh: p.lemma.simplified })),
  ];
  for (const d of backup.dict) {
    if (!isPhrase(d)) continue;
    counts.phrases += 1;
    if (!containsHanzi(d.zh)) {
      issues.push({ kind: 'invalidSimplified', legacyId: d.id, zh: d.zh, py: d.py });
      continue;
    }
    const ids = linkable.filter((l) => d.zh.includes(l.zh)).map((l) => l.id);
    if (!ids.length)
      issues.push({ kind: 'phraseWithoutLemma', legacyId: d.id, zh: d.zh, py: d.py });
    addExample(legacyIds.dict(d.id), ids, d.zh, d.py, d.it);
  }

  // 4. Stati di ripasso.
  const cardById = new Map(backup.cards.map((c) => [c.id, c]));
  const takenPairs = new Map<string, string | undefined>(
    existing.states.map((s) => [`${s.lemmaId}|${s.competency}`, s.legacyId]),
  );
  const states: PlannedState[] = [];
  for (const [key, raw] of Object.entries(backup.srs)) {
    const card = cardById.get(key);
    if (!card) {
      issues.push({
        kind: key.startsWith('d_') ? 'srsDKey' : 'srsUnknownCard',
        legacyId: key,
        detail:
          key.startsWith('d_') && dictById.has(key.slice(2))
            ? `dict:${key.slice(2)}`
            : undefined,
      });
      continue;
    }
    const lemmaId = lemmaOfCard.get(card.id);
    if (!lemmaId) {
      issues.push({ kind: 'srsOfPhrase', legacyId: key, zh: card.zh, py: card.py });
      continue;
    }
    const legacyId = legacyIds.srs(card.id);
    const converted = convertSrsEntry(raw);
    if (!converted.ok) {
      if (converted.reason === 'invalid') {
        issues.push({
          kind: 'srsInvalid',
          legacyId: key,
          zh: card.zh,
          py: card.py,
          detail: `${converted.field}=${JSON.stringify(converted.value) ?? 'undefined'}`,
        });
      }
      continue;
    }
    if (!competency) {
      issues.push({ kind: 'srsNoCompetency', legacyId: key, zh: card.zh, py: card.py });
      continue;
    }
    const pair = `${lemmaId}|${competency}`;
    if (takenPairs.has(pair)) {
      if (takenPairs.get(pair) === legacyId) counts.statesExisting += 1;
      else issues.push({ kind: 'srsConflict', legacyId: key, zh: card.zh, py: card.py });
      continue;
    }
    takenPairs.set(pair, legacyId);
    const { firstReview, ...fields } = converted.fields;
    states.push({
      raw,
      state: {
        id: options.newId(),
        lemmaId,
        competency,
        ...fields,
        paramsVersion: LEGACY_PARAMS_VERSION,
        createdAt: firstReview ?? fields.lastReview ?? nowIso,
        updatedAt: nowIso,
        legacyId,
      },
    });
    counts.statesNew += 1;
  }

  // 5. Storico delle risposte.
  const kinds: Record<string, number> = {};
  const grades: Record<string, number> = {};
  const seen = new Map<string, number>();
  const reviews: ReviewRecord[] = [];
  for (const e of backup.log) {
    const kind = str(e.k) || '(vuoto)';
    kinds[kind] = (kinds[kind] ?? 0) + 1;
    const gradeKey = e.g === undefined ? '(vuoto)' : String(e.g);
    grades[gradeKey] = (grades[gradeKey] ?? 0) + 1;

    const base = `${e.id}|${str(e.t)}|${str(e.k)}`;
    const nth = seen.get(base) ?? 0;
    seen.set(base, nth + 1);
    const legacyId = legacyIds.log(e.id, e.t, e.k, nth);
    const card = cardById.get(e.id);
    if (!card) {
      issues.push({ kind: 'reviewUnknownCard', legacyId: e.id, detail: str(e.t) });
      continue;
    }
    const lemmaId = lemmaOfCard.get(card.id);
    if (!lemmaId) {
      issues.push({ kind: 'reviewOfPhrase', legacyId: e.id, zh: card.zh, py: card.py });
      continue;
    }
    const answeredAt = legacyTime(e.t);
    if (!answeredAt) {
      issues.push({
        kind: 'reviewInvalidTime',
        legacyId: e.id,
        zh: card.zh,
        py: card.py,
        detail: str(e.t),
      });
      continue;
    }
    const rating = legacyRating(e.g);
    if (!rating) {
      issues.push({
        kind: 'reviewInvalidGrade',
        legacyId: e.id,
        zh: card.zh,
        py: card.py,
        detail: JSON.stringify(e.g) ?? 'undefined',
      });
      continue;
    }
    if (!competency) {
      issues.push({
        kind: 'reviewNoCompetency',
        legacyId: e.id,
        zh: card.zh,
        py: card.py,
      });
      continue;
    }
    if (existing.reviewLegacyIds.has(legacyId)) {
      counts.reviewsExisting += 1;
      continue;
    }
    const ok = legacyOk(e.ok);
    if (ok !== null && ok !== rating >= 2) {
      issues.push({
        kind: 'reviewOkMismatch',
        legacyId: e.id,
        zh: card.zh,
        py: card.py,
        detail: `g=${String(e.g)} ok=${String(e.ok)}`,
      });
    }
    const ms = num(e.ms);
    reviews.push({
      id: options.newId(),
      lemmaId,
      competency,
      rating,
      answeredAt,
      responseMs: Number.isFinite(ms) && ms >= 0 ? Math.round(ms) : 0,
      sessionId: null,
      previousState: null,
      legacyId,
      legacy: {
        source: LEGACY_PREFIX,
        k: e.k ?? null,
        g: e.g ?? null,
        ok: e.ok ?? null,
        n: e.n ?? null,
      },
    });
    counts.reviewsNew += 1;
  }
  const known = new Set<string>(KNOWN_LOG_KINDS);
  for (const [kind, count] of Object.entries(kinds)) {
    if (!known.has(kind))
      issues.push({ kind: 'unknownKind', legacyId: kind, detail: String(count) });
  }

  // 6. Impostazioni.
  const settings: Record<string, unknown> = {};
  for (const key of IMPORTED_SETTING_KEYS)
    if (key in backup.set) settings[key] = backup.set[key];
  const theme = themeFrom(backup.set);
  const used = new Set<string>([
    ...IMPORTED_SETTING_KEYS,
    ...(theme ? ['theme', 'dark'] : []),
  ]);
  const settingKeys = Object.keys(backup.set).filter((k) => !used.has(k));

  return {
    lemmas,
    examples,
    states,
    reviews,
    counts,
    issues,
    kinds,
    grades,
    competency: {
      inferred: inferred.competency,
      reason: inferred.reason,
      used: competency,
    },
    settings,
    theme,
    notMigrated: {
      sections: backup.skippedSections,
      settingKeys,
      malformed: backup.malformed.dict + backup.malformed.cards + backup.malformed.log,
    },
  };
}

/** Conteggio dei problemi per tipo, per il riepilogo. */
export function issueCounts(
  issues: readonly ImportIssue[],
): Partial<Record<IssueKind, number>> {
  const out: Partial<Record<IssueKind, number>> = {};
  for (const i of issues) out[i.kind] = (out[i.kind] ?? 0) + 1;
  return out;
}
