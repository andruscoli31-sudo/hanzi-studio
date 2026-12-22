// Catalogo di partenza: tipi, lettura dei file, validazione completa e manifest (funzioni pure, senza rete né archivio).
import {
  GRAMMAR_ERROR_CATEGORIES,
  INITIAL_GRAMMAR_IDS,
  type Bilingual,
  type GrammarCard,
} from './grammar';
import { cleanHanzi, containsHanzi, isValidHanzi } from './hanzi';
import { listPinyin, type HskEntry } from './hskList';
import { PARTS_OF_SPEECH, type PartOfSpeech } from './model';
import { parsePinyin, pinyinToNumeric } from './pinyin';
import { normalizeAnswer } from './production';

export const CATALOG_SCHEMA = 'hanzi-studio/catalogo@1';
export const CATALOG_MANIFEST_SCHEMA = 'hanzi-studio/catalogo-manifest@1';
export const CATALOG_MANIFEST = 'manifest.json';
/** Voci al massimo in un file: i file restano piccoli e si caricano uno alla volta. */
export const CATALOG_MAX_ITEMS = 300;

export const CATALOG_TYPES = [
  'lemmi',
  'frasi',
  'grammatica',
  'errori',
  'dialoghi',
  'testi',
] as const;
export type CatalogType = (typeof CATALOG_TYPES)[number];

/** Livelli dei file: 7 è la fascia 7–9, come nella lista ufficiale. */
export const CATALOG_LEVELS = [1, 2, 3, 4, 5, 6, 7] as const;
export type CatalogLevel = (typeof CATALOG_LEVELS)[number];

const ID_PREFIX: Record<CatalogType, string> = {
  lemmi: 'lem-',
  frasi: 'fra-',
  grammatica: 'gram-',
  errori: 'err-',
  dialoghi: 'dia-',
  testi: 'txt-',
};

/** Categorie degli errori tipici: quelle della grammatica più lessico e altro. */
export const MISTAKE_CATEGORIES = [
  ...GRAMMAR_ERROR_CATEGORIES,
  'vocabulary',
  'other',
] as const;
export type MistakeCategory = (typeof MISTAKE_CATEGORIES)[number];

export interface CatalogOrigin {
  kind: 'human' | 'ai';
  author: string;
  license: string;
  review: 'toVerify' | 'verified';
  reference: string | null;
}

interface CatalogBase {
  id: string;
  source: CatalogOrigin;
  retired?: boolean;
  /** Livello del file, aggiunto alla lettura (nel file sta solo nella busta). */
  level: CatalogLevel;
}

/** Testo cinese con pinyin e italiano; l'inglese è facoltativo. */
export interface CatalogLine {
  zh: string;
  pinyin: string;
  it: string;
  en?: string;
}

export interface CatalogQuestion {
  q: string;
  options: string[];
  answer: string;
  why: string;
}

export interface CatalogLemma extends CatalogBase {
  simplified: string;
  pinyin: string;
  meaningsIt: string[];
  meaningsEn?: string[];
  partOfSpeech: PartOfSpeech | null;
}

export interface CatalogPhrase extends CatalogBase, CatalogLine {
  words: string[];
  grammarIds: string[];
}

/** Scheda di grammatica: livello, stato e riferimento vengono dalla busta e da `source`. */
export type CatalogGrammar = GrammarCard & Omit<CatalogBase, 'level'>;

export interface CatalogMistake extends CatalogBase {
  wrong: string;
  wrongPinyin: string;
  right: string;
  rightPinyin: string;
  why: Bilingual;
  errorCategory: MistakeCategory;
  grammarId: string | null;
  words: string[];
}

export interface CatalogDialogue extends CatalogBase {
  title: CatalogLine;
  scenario: Bilingual;
  turns: (CatalogLine & { speaker: string })[];
  words: string[];
  grammarIds: string[];
  questions?: CatalogQuestion[];
}

export interface CatalogText extends CatalogBase {
  title: CatalogLine;
  paragraphs: CatalogLine[];
  words: string[];
  grammarIds: string[];
  questions?: CatalogQuestion[];
}

export interface CatalogItems {
  lemmi: CatalogLemma;
  frasi: CatalogPhrase;
  grammatica: CatalogGrammar;
  errori: CatalogMistake;
  dialoghi: CatalogDialogue;
  testi: CatalogText;
}

export interface CatalogFileEntry {
  path: string;
  type: CatalogType;
  level: CatalogLevel;
  count: number;
  sha256: string;
}

export interface CatalogManifest {
  schema: typeof CATALOG_MANIFEST_SCHEMA;
  /** Ricavata dal contenuto di tutti i file: cambia se e solo se cambia il catalogo. */
  version: string;
  files: CatalogFileEntry[];
}

/** Un file del catalogo: percorso sotto `public/catalogo/` e testo. */
export interface CatalogFile {
  path: string;
  text: string;
}

export interface CatalogIssue {
  severity: 'error' | 'warning';
  file: string;
  id: string | null;
  field: string;
  message: string;
}

// ---------- lettura ----------

const FILE_RE = /^([a-z]+)\/([a-z]+)-hsk([1-7])-\d{2,3}\.json$/;

/** Tipo e livello dal nome (`lemmi/lemmi-hsk1-01.json`); null se il nome non segue la regola. */
export function parseCatalogPath(
  path: string,
): { type: CatalogType; level: CatalogLevel } | null {
  const m = FILE_RE.exec(path);
  if (!m || m[1] !== m[2] || !(CATALOG_TYPES as readonly string[]).includes(m[1]))
    return null;
  return { type: m[1] as CatalogType, level: Number(m[3]) as CatalogLevel };
}

/**
 * Voci di un file già validato in fase di build. Controlla solo la busta: aggiunge il livello e, per la
 * grammatica, stato di verifica e riferimento presi da `source`.
 */
export function readCatalogItems<T extends CatalogType>(
  type: T,
  text: string,
): CatalogItems[T][] {
  const data = JSON.parse(text) as {
    schema?: string;
    type?: string;
    level?: CatalogLevel;
    items?: Record<string, unknown>[];
  };
  if (data.schema !== CATALOG_SCHEMA || data.type !== type || !Array.isArray(data.items))
    throw new Error('File del catalogo non valido');
  return data.items.map((item) => {
    const source = item.source as CatalogOrigin;
    return {
      ...item,
      level: data.level,
      ...(type === 'grammatica'
        ? { status: source.review, reference: source.reference }
        : {}),
    } as unknown as CatalogItems[T];
  });
}

/**
 * Chiave di una parola: caratteri e pinyin numerico, senza spazi, apostrofi e maiuscole. La lista HSK scrive
 * «péng you» e «Shuǐ», il catalogo «péngyou» e «shuǐ»: sono la stessa parola.
 */
export function wordKey(simplified: string, pinyin: string): string {
  const numeric = pinyinToNumeric(listPinyin(pinyin));
  return `${cleanHanzi(simplified)}|${numeric.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
}

// ---------- validazione ----------

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

const ID_RE = /^[a-z]+(?:-[a-z0-9]+)+$/;
const MARKUP_RE =
  /<\/?[a-z][^>]*>|<!--|&(?:[a-z]+|#\d+);|\*\*|__|`|\]\(|^\s*(?:#{1,6}|[-*>])\s/im;

/** Campi ammessi per tipo (oltre ai comuni): un nome sbagliato si scopre subito. */
const COMMON = ['id', 'source', 'retired'];
const FIELDS: Record<CatalogType, string[]> = {
  lemmi: ['simplified', 'pinyin', 'meaningsIt', 'meaningsEn', 'partOfSpeech'],
  frasi: ['zh', 'pinyin', 'it', 'en', 'words', 'grammarIds'],
  grammatica: [
    'title',
    'pattern',
    'patternPinyin',
    'level',
    'explanation',
    'conditions',
    'register',
    'examples',
    'contrastive',
    'interference',
    'words',
    'errorCategory',
    'reference',
    'status',
    'recognition',
    'reorder',
    'translation',
    'production',
  ],
  errori: [
    'wrong',
    'wrongPinyin',
    'right',
    'rightPinyin',
    'why',
    'errorCategory',
    'grammarId',
    'words',
  ],
  dialoghi: ['title', 'scenario', 'turns', 'words', 'grammarIds', 'questions'],
  testi: ['title', 'paragraphs', 'words', 'grammarIds', 'questions'],
};

/** Controlli su una voce; ogni metodo segnala il campo con il suo percorso (es. `turns[2].pinyin`). */
class ItemCheck {
  constructor(
    private readonly report: (
      severity: 'error' | 'warning',
      field: string,
      message: string,
    ) => void,
  ) {}

  error(field: string, message: string): void {
    this.report('error', field, message);
  }
  warn(field: string, message: string): void {
    this.report('warning', field, message);
  }

  text(v: unknown, field: string): v is string {
    if (isText(v)) return true;
    this.error(
      field,
      v === undefined ? 'campo obbligatorio mancante' : 'testo vuoto o non valido',
    );
    return false;
  }

  optionalText(v: unknown, field: string): void {
    if (v !== undefined) this.text(v, field);
  }

  list(v: unknown, field: string, min = 0): unknown[] {
    if (!Array.isArray(v)) {
      this.error(
        field,
        v === undefined ? 'campo obbligatorio mancante' : 'deve essere un elenco',
      );
      return [];
    }
    if (v.length < min) this.error(field, `servono almeno ${min} elementi`);
    return v;
  }

  texts(v: unknown, field: string, min = 0): string[] {
    return this.list(v, field, min).filter((x, i): x is string =>
      this.text(x, `${field}[${i}]`),
    );
  }

  object(v: unknown, field: string): Json {
    if (isObject(v)) return v;
    this.error(
      field,
      v === undefined ? 'campo obbligatorio mancante' : 'deve essere un oggetto',
    );
    return {};
  }

  oneOf(v: unknown, allowed: readonly unknown[], field: string): void {
    if (!allowed.includes(v))
      this.error(
        field,
        v === undefined
          ? 'campo obbligatorio mancante'
          : `valore non ammesso: ${JSON.stringify(v)}`,
      );
  }

  /** Coppia caratteri + pinyin con i toni. */
  chinese(zh: unknown, pinyin: unknown, zhField: string, pinyinField: string): void {
    const zhOk = this.text(zh, zhField);
    if (zhOk && !containsHanzi(zh)) this.error(zhField, 'mancano i caratteri cinesi');
    if (!this.text(pinyin, pinyinField)) return;
    const parsed = parsePinyin(pinyin);
    const syllables = parsed.tokens.filter((t) => t.kind === 'syllable').length;
    if (!parsed.valid || !syllables || containsHanzi(pinyin))
      return this.error(pinyinField, `pinyin non valido: «${pinyin}»`);
    if (/[a-zü][0-5]/i.test(pinyin))
      return this.error(pinyinField, 'toni con i segni (mā), non con i numeri');
    // Una sola sillaba senza segno è una particella (了 le); in più sillabe almeno una ha il tono.
    if (!parsed.hasTone && syllables > 1)
      return this.error(pinyinField, `mancano i toni: «${pinyin}»`);
    if (zhOk && !/[a-z0-9]/i.test(zh)) {
      const chars = zh.match(/\p{Script=Han}/gu)?.length ?? 0;
      if (chars !== syllables)
        this.warn(pinyinField, `${syllables} sillabe per ${chars} caratteri`);
    }
  }

  bilingual(v: unknown, field: string): void {
    const b = this.object(v, field);
    if (!isObject(v)) return;
    this.text(b.it, `${field}.it`);
    this.optionalText(b.en, `${field}.en`);
  }

  line(v: unknown, field: string): Json {
    const l = this.object(v, field);
    if (!isObject(v)) return l;
    this.chinese(l.zh, l.pinyin, `${field}.zh`, `${field}.pinyin`);
    this.text(l.it, `${field}.it`);
    this.optionalText(l.en, `${field}.en`);
    return l;
  }

  words(v: unknown, min = 0): void {
    this.texts(v, 'words', min).forEach((w, i) => {
      if (!isValidHanzi(w)) this.error(`words[${i}]`, `non sono caratteri: «${w}»`);
    });
  }

  questions(v: unknown): void {
    if (v === undefined) return;
    this.list(v, 'questions').forEach((raw, i) => {
      const f = `questions[${i}]`;
      const q = this.object(raw, f);
      this.text(q.q, `${f}.q`);
      const options = this.texts(q.options, `${f}.options`, 2);
      if (new Set(options).size !== options.length)
        this.error(`${f}.options`, 'opzioni ripetute');
      if (this.text(q.answer, `${f}.answer`) && !options.includes(q.answer))
        this.error(`${f}.answer`, `«${q.answer}» non è tra le opzioni`);
      this.text(q.why, `${f}.why`);
    });
  }
}

function checkOrigin(c: ItemCheck, v: unknown): void {
  const s = c.object(v, 'source');
  if (!isObject(v)) return;
  c.oneOf(s.kind, ['human', 'ai'], 'source.kind');
  c.text(s.author, 'source.author');
  c.text(s.license, 'source.license');
  c.oneOf(s.review, ['toVerify', 'verified'], 'source.review');
  if (s.reference !== null) c.text(s.reference, 'source.reference');
}

function checkGrammar(c: ItemCheck, item: Json, level: CatalogLevel): void {
  c.bilingual(item.title, 'title');
  c.text(item.pattern, 'pattern');
  // La formula mescola pinyin e segnaposto («A bǐ B»): non si analizza come pinyin.
  c.text(item.patternPinyin, 'patternPinyin');
  c.bilingual(item.explanation, 'explanation');
  c.list(item.conditions, 'conditions', 1).forEach((b, i) =>
    c.bilingual(b, `conditions[${i}]`),
  );
  c.bilingual(item.register, 'register');
  c.list(item.examples, 'examples', 1).forEach((raw, i) => {
    const f = `examples[${i}]`;
    const e = c.object(raw, f);
    c.chinese(e.zh, e.pinyin, `${f}.zh`, `${f}.pinyin`);
    c.bilingual(e.tr, `${f}.tr`);
  });
  c.list(item.contrastive, 'contrastive', 1).forEach((raw, i) => {
    const f = `contrastive[${i}]`;
    const e = c.object(raw, f);
    c.chinese(e.wrong, e.wrongPinyin, `${f}.wrong`, `${f}.wrongPinyin`);
    c.chinese(e.right, e.rightPinyin, `${f}.right`, `${f}.rightPinyin`);
    c.bilingual(e.note, `${f}.note`);
  });
  c.bilingual(item.interference, 'interference');
  c.words(item.words, 1);
  c.oneOf(item.errorCategory, GRAMMAR_ERROR_CATEGORIES, 'errorCategory');

  const recognition = c.object(item.recognition, 'recognition');
  const options = c.list(recognition.options, 'recognition.options', 2);
  options.forEach((raw, i) => {
    const f = `recognition.options[${i}]`;
    const o = c.object(raw, f);
    c.chinese(o.zh, o.pinyin, `${f}.zh`, `${f}.pinyin`);
    c.oneOf(o.correct, [true, false], `${f}.correct`);
  });
  if (options.filter((o) => isObject(o) && o.correct === true).length !== 1)
    c.error('recognition.options', 'una sola opzione deve essere giusta');

  const reorder = c.object(item.reorder, 'reorder');
  const segments = c.texts(reorder.segments, 'reorder.segments', 2);
  const answers = c.texts(reorder.answers, 'reorder.answers', 1);
  if (answers[0])
    c.chinese(answers[0], reorder.pinyin, 'reorder.answers', 'reorder.pinyin');
  if (
    segments.length &&
    answers.length &&
    !answers.map(normalizeAnswer).includes(normalizeAnswer(segments.join('')))
  )
    c.error('reorder.answers', 'manca la frase formata dai segmenti nell’ordine dato');

  const translation = c.object(item.translation, 'translation');
  c.bilingual(translation.source, 'translation.source');
  const accepted = c.texts(translation.answers, 'translation.answers', 1);
  if (accepted[0])
    c.chinese(
      accepted[0],
      translation.pinyin,
      'translation.answers',
      'translation.pinyin',
    );

  const production = c.object(item.production, 'production');
  c.bilingual(production.prompt, 'production.prompt');
  c.list(production.required, 'production.required', 1).forEach((g, i) =>
    c.texts(g, `production.required[${i}]`, 1),
  );
  c.list(production.checklist, 'production.checklist', 1).forEach((b, i) =>
    c.bilingual(b, `production.checklist[${i}]`),
  );

  // Campi che stanno già nella busta o in `source`: facoltativi qui, ma mai diversi.
  const source = isObject(item.source) ? item.source : {};
  if (item.level !== undefined && item.level !== level)
    c.error('level', 'diverso dal livello del file');
  if (item.status !== undefined && item.status !== source.review)
    c.error('status', 'diverso da source.review');
  if (item.reference !== undefined && item.reference !== source.reference)
    c.error('reference', 'diverso da source.reference');
  if (source.review === 'verified' && !isText(source.reference))
    c.error('source.reference', 'una scheda verificata deve citare il riferimento');
}

function checkItem(
  c: ItemCheck,
  type: CatalogType,
  item: Json,
  level: CatalogLevel,
): void {
  checkOrigin(c, item.source);
  if (item.retired !== undefined) c.oneOf(item.retired, [true, false], 'retired');
  for (const key of Object.keys(item))
    if (!COMMON.includes(key) && !FIELDS[type].includes(key))
      c.error(key, 'campo non previsto dal formato');

  switch (type) {
    case 'lemmi':
      c.chinese(item.simplified, item.pinyin, 'simplified', 'pinyin');
      if (
        isText(item.simplified) &&
        (!isValidHanzi(item.simplified) ||
          cleanHanzi(item.simplified) !== item.simplified)
      )
        c.error('simplified', 'solo caratteri cinesi, senza spazi né punteggiatura');
      c.texts(item.meaningsIt, 'meaningsIt', 1);
      if (item.meaningsEn !== undefined) c.texts(item.meaningsEn, 'meaningsEn', 1);
      c.oneOf(item.partOfSpeech, [...PARTS_OF_SPEECH, null], 'partOfSpeech');
      return;
    case 'frasi':
      c.chinese(item.zh, item.pinyin, 'zh', 'pinyin');
      c.text(item.it, 'it');
      c.optionalText(item.en, 'en');
      c.words(item.words, 1);
      if (isText(item.zh) && Array.isArray(item.words))
        item.words.forEach((w, i) => {
          if (isText(w) && !(item.zh as string).includes(w))
            c.warn(`words[${i}]`, `«${w}» non compare nella frase`);
        });
      c.texts(item.grammarIds, 'grammarIds');
      return;
    case 'grammatica':
      return checkGrammar(c, item, level);
    case 'errori':
      c.chinese(item.wrong, item.wrongPinyin, 'wrong', 'wrongPinyin');
      c.chinese(item.right, item.rightPinyin, 'right', 'rightPinyin');
      if (isText(item.wrong) && item.wrong === item.right)
        c.error('right', 'uguale alla frase sbagliata');
      c.bilingual(item.why, 'why');
      c.oneOf(item.errorCategory, MISTAKE_CATEGORIES, 'errorCategory');
      if (item.grammarId !== null) c.text(item.grammarId, 'grammarId');
      c.words(item.words);
      return;
    case 'dialoghi':
      c.line(item.title, 'title');
      c.bilingual(item.scenario, 'scenario');
      c.list(item.turns, 'turns', 2).forEach((raw, i) => {
        const turn = c.line(raw, `turns[${i}]`);
        if (isObject(raw)) c.text(turn.speaker, `turns[${i}].speaker`);
      });
      c.words(item.words);
      c.texts(item.grammarIds, 'grammarIds');
      return c.questions(item.questions);
    case 'testi':
      c.line(item.title, 'title');
      c.list(item.paragraphs, 'paragraphs', 1).forEach((p, i) =>
        c.line(p, `paragraphs[${i}]`),
      );
      c.words(item.words);
      c.texts(item.grammarIds, 'grammarIds');
      return c.questions(item.questions);
  }
}

/** Tutti i testi di una voce, con il percorso del campo. */
function* strings(v: unknown, path = ''): Generator<[string, string]> {
  if (typeof v === 'string') yield [path, v];
  else if (Array.isArray(v))
    for (let i = 0; i < v.length; i++) yield* strings(v[i], `${path}[${i}]`);
  else if (isObject(v))
    for (const [k, x] of Object.entries(v)) yield* strings(x, path ? `${path}.${k}` : k);
}

/** Validazione di tutto il catalogo: ogni file, ogni voce e i riferimenti tra le voci. */
export function validateCatalog(
  files: readonly CatalogFile[],
  hskEntries: readonly HskEntry[],
): CatalogIssue[] {
  const issues: CatalogIssue[] = [];
  const hsk = new Map(hskEntries.map((e) => [e.zh, e]));
  const ids = new Map<string, string>();
  const words = new Map<string, string>();
  const lemmaChars = new Set<string>();
  const grammarIds = new Set<string>();
  const items: {
    c: ItemCheck;
    type: CatalogType;
    item: Json;
  }[] = [];

  for (const { path, text } of files) {
    const fileError = (field: string, message: string) =>
      issues.push({ severity: 'error', file: path, id: null, field, message });
    const named = parseCatalogPath(path);
    if (!named) {
      fileError(
        'nome',
        'il nome deve essere <tipo>/<tipo>-hsk<1–7>-<NN>.json (es. lemmi/lemmi-hsk1-01.json)',
      );
      continue;
    }
    if (text.startsWith('\uFEFF'))
      fileError('file', 'BOM iniziale: salvare in UTF-8 senza BOM');
    let data: unknown;
    try {
      data = JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch (e) {
      fileError('file', `JSON non valido: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }
    if (!isObject(data)) {
      fileError('file', 'manca la busta { schema, type, level, items }');
      continue;
    }
    if (data.schema !== CATALOG_SCHEMA)
      fileError('schema', `deve essere «${CATALOG_SCHEMA}»`);
    if (data.type !== named.type)
      fileError('type', `deve essere «${named.type}», come nel nome del file`);
    if (data.level !== named.level)
      fileError('level', `deve essere ${named.level}, come nel nome del file`);
    if (!Array.isArray(data.items)) {
      fileError('items', 'deve essere un elenco');
      continue;
    }
    if (data.items.length > CATALOG_MAX_ITEMS)
      fileError(
        'items',
        `${data.items.length} voci: al massimo ${CATALOG_MAX_ITEMS} per file`,
      );

    data.items.forEach((item: unknown, index) => {
      if (!isObject(item)) return fileError(`items[${index}]`, 'deve essere un oggetto');
      const id = isText(item.id) ? item.id : null;
      const c = new ItemCheck((severity, field, message) =>
        issues.push({
          severity,
          file: path,
          id: id ?? `items[${index}]`,
          field,
          message,
        }),
      );
      items.push({ c, type: named.type, item });
      if (!id) c.error('id', 'campo obbligatorio mancante');
      else {
        const initial =
          named.type === 'grammatica' &&
          (INITIAL_GRAMMAR_IDS as readonly string[]).includes(id);
        if (!initial && !(ID_RE.test(id) && id.startsWith(ID_PREFIX[named.type])))
          c.error(
            'id',
            `deve iniziare con «${ID_PREFIX[named.type]}» e avere solo minuscole ASCII, cifre e trattini`,
          );
        const other = ids.get(id);
        if (other) c.error('id', `id già usato in ${other}`);
        else ids.set(id, path);
        if (named.type === 'grammatica') grammarIds.add(id);
      }
      for (const [field, s] of strings(item)) {
        if (s !== s.normalize('NFC')) c.error(field, 'testo non in Unicode NFC');
        if (/[\uFEFF\u200B-\u200D\u2060]/.test(s)) c.error(field, 'caratteri invisibili');
        if (MARKUP_RE.test(s)) c.error(field, 'niente HTML né Markdown');
      }
      checkItem(c, named.type, item, named.level);

      if (named.type === 'lemmi' && isText(item.simplified) && item.retired !== true) {
        lemmaChars.add(item.simplified);
        const entry = hsk.get(item.simplified);
        if (entry && entry.level !== named.level)
          c.error(
            'level',
            `nella lista HSK 3.0 «${item.simplified}» è di livello ${entry.level}, il file è di livello ${named.level}`,
          );
        if (isText(item.pinyin)) {
          const key = wordKey(item.simplified, item.pinyin);
          const twin = words.get(key);
          if (twin)
            c.error(
              'simplified',
              `lemma duplicato: stessi caratteri e pinyin di ${twin}`,
            );
          else words.set(key, id ?? path);
          if (entry && wordKey(entry.zh, entry.py) !== key)
            c.warn(
              'pinyin',
              `la lista HSK scrive «${entry.py}»: con un pinyin diverso la griglia HSK non usa questa voce`,
            );
        }
      }
    });
  }

  // Riferimenti tra le voci: solo dopo aver letto tutti i file.
  for (const { c, item } of items) {
    if (Array.isArray(item.grammarIds))
      item.grammarIds.forEach((g: unknown, i) => {
        if (isText(g) && !grammarIds.has(g))
          c.error(`grammarIds[${i}]`, `struttura inesistente: «${g}»`);
      });
    if (isText(item.grammarId) && !grammarIds.has(item.grammarId))
      c.error('grammarId', `struttura inesistente: «${item.grammarId}»`);
    if (Array.isArray(item.words))
      item.words.forEach((w: unknown, i) => {
        if (isText(w) && !lemmaChars.has(w))
          c.warn(`words[${i}]`, `«${w}» non è tra i lemmi del catalogo`);
      });
  }
  return issues;
}

export function formatIssue(i: CatalogIssue): string {
  return `${i.file} · ${i.id ?? '(file)'} · ${i.field}: ${i.message}`;
}

// ---------- manifest ----------

/** Manifest dei file (già validati), in ordine di percorso. `sha256` calcola l'impronta del testo. */
export async function buildManifest(
  files: readonly CatalogFile[],
  sha256: (text: string) => Promise<string>,
): Promise<CatalogManifest> {
  const entries: CatalogFileEntry[] = [];
  for (const { path, text } of [...files].sort((a, b) => (a.path < b.path ? -1 : 1))) {
    const named = parseCatalogPath(path);
    if (!named) throw new Error(`Nome di file non valido: ${path}`);
    entries.push({
      path,
      ...named,
      count: (JSON.parse(text) as { items: unknown[] }).items.length,
      sha256: await sha256(text),
    });
  }
  const version = (
    await sha256(entries.map((e) => `${e.path} ${e.sha256}`).join('\n'))
  ).slice(0, 12);
  return { schema: CATALOG_MANIFEST_SCHEMA, version, files: entries };
}

export function manifestText(manifest: CatalogManifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
