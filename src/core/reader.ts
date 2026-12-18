// Lettore di testi (fase 7a): divisione in parole sull'archivio, livello di conoscenza, metadati e testo proposto.
import type { HskLevel, Lemma, SrsState } from './model';

/** Un testo da leggere, scritto o importato dall'utente. */
export interface ReadingText {
  id: string;
  title: string;
  body: string;
  /** Fonte dichiarata (per esempio «scritto da me» o il nome dell'opera con licenza). */
  source: string;
  /** Parole aggiunte a mano per questo testo (unione di caratteri). */
  customWords: string[];
  /** Parole da non riconoscere in questo testo (divisione a mano). */
  splitWords: string[];
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export type TextInput = Pick<ReadingText, 'title' | 'body' | 'source'>;

/** Livello di conoscenza di una parola, dal meno al più noto (scala di colore). */
export const KNOWLEDGE_LEVELS = ['unknown', 'new', 'learning', 'known'] as const;
export type Knowledge = (typeof KNOWLEDGE_LEVELS)[number];

export type Token =
  | { kind: 'word'; text: string; lemmaId: string | null; start: number }
  | { kind: 'other'; text: string; start: number };

export interface Sentence {
  index: number;
  tokens: Token[];
}

/** Lunghezza massima (in caratteri) di una parola cercata nell'archivio. */
export const MAX_WORD_LENGTH = 8;
export const KNOWN_THRESHOLD = { min: 1, max: 60, default: 7 } as const;
/** Un testo «breve» per la proposta dopo il ripasso (caratteri cinesi). */
export const SHORT_TEXT_CHARS = 400;

const HAN = /\p{Script=Han}/u;
const SENTENCE_END = /[。！？!?；;\n]/u;

/** Indice parola → lemma; con più lemmi per gli stessi caratteri vince il primo creato. */
export function buildWordIndex(lemmas: readonly Lemma[]): Map<string, Lemma> {
  const index = new Map<string, Lemma>();
  const sorted = [...lemmas]
    .filter((l) => !l.archived)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const l of sorted) if (!index.has(l.simplified)) index.set(l.simplified, l);
  return index;
}

/**
 * Divide il testo in frasi e parole con la corrispondenza più lunga sull'archivio (più le parole unite a
 * mano, meno quelle divise a mano). I caratteri senza corrispondenza restano parole di un carattere.
 */
export function segmentText(
  body: string,
  index: ReadonlyMap<string, Lemma>,
  custom: { customWords?: readonly string[]; splitWords?: readonly string[] } = {},
  splitter: ((han: string) => string[]) | null = null,
): Sentence[] {
  const extra = new Set(custom.customWords ?? []);
  const banned = new Set(custom.splitWords ?? []);
  const chars = [...body];
  // Con jieba: per ogni blocco di caratteri cinesi, la fine della parola che jieba propone per ogni posizione.
  const pieceEndCache = new Map<number, number>();
  const pieceEndAt = (start: number): number => {
    const hit = pieceEndCache.get(start);
    if (hit !== undefined) return hit;
    if (!splitter) return start + 1;
    let end = start;
    while (end < chars.length && HAN.test(chars[end])) end++;
    const run = chars.slice(start, end).join('');
    let pos = start;
    for (const w of splitter(run)) {
      const n = [...w].length;
      for (let k = 0; k < n; k++) pieceEndCache.set(pos + k, pos + n);
      pos += n;
    }
    return pieceEndCache.get(start) ?? start + 1;
  };
  const sentences: Sentence[] = [];
  let tokens: Token[] = [];
  let offset = 0;
  const flush = () => {
    if (tokens.some((t) => t.kind === 'word')) {
      sentences.push({ index: sentences.length, tokens });
    } else if (tokens.length && sentences.length) {
      sentences[sentences.length - 1].tokens.push(...tokens);
    }
    tokens = [];
  };
  let i = 0;
  while (i < chars.length) {
    const c = chars[i];
    if (!HAN.test(c)) {
      const last = tokens[tokens.length - 1];
      if (last && last.kind === 'other' && !SENTENCE_END.test(c)) last.text += c;
      else tokens.push({ kind: 'other', text: c, start: offset });
      offset += c.length;
      i += 1;
      if (SENTENCE_END.test(c)) {
        // La punteggiatura finale (anche ripetuta, o con virgolette di chiusura) resta nella frase.
        while (
          i < chars.length &&
          /[。！？!?”’」』)）\s]/u.test(chars[i]) &&
          chars[i] !== '\n'
        ) {
          tokens[tokens.length - 1].text += chars[i];
          offset += chars[i].length;
          i += 1;
        }
        flush();
      }
      continue;
    }
    // Non si supera la parola proposta da jieba (senza jieba: la divisione precedente, due caratteri al massimo).
    const limit = splitter
      ? Math.min(MAX_WORD_LENGTH, pieceEndAt(i) - i)
      : MAX_WORD_LENGTH;
    let len = 0;
    for (let n = Math.min(MAX_WORD_LENGTH, chars.length - i); n >= 1; n--) {
      if (n > limit) continue;
      const word = chars.slice(i, i + n).join('');
      if (n > 1 && [...word].some((x) => !HAN.test(x))) continue;
      if (banned.has(word)) continue;
      if (index.has(word) || extra.has(word)) {
        len = n;
        break;
      }
    }
    if (len === 0 && splitter) {
      // Nessuna parola dell'archivio all'inizio: il pezzo di jieba si spezza prima della prima parola dell'archivio che c'è dentro.
      len = limit;
      for (let j = i + 1; j < i + limit; j++) {
        const hit = Array.from(
          { length: Math.min(MAX_WORD_LENGTH, i + limit - j) },
          (_, k) => chars.slice(j, j + k + 1).join(''),
        ).some((w) => (index.has(w) || extra.has(w)) && !banned.has(w));
        if (hit) {
          len = j - i;
          break;
        }
      }
    }
    if (len === 0) len = 1;
    const text = chars.slice(i, i + len).join('');
    tokens.push({
      kind: 'word',
      text,
      lemmaId: index.get(text)?.id ?? null,
      start: offset,
    });
    offset += text.length;
    i += len;
  }
  flush();
  return sentences;
}

/** Stabilità media delle competenze del lemma (giorni); null se il lemma non ha stati. */
export function meanStability(states: readonly SrsState[]): number | null {
  if (!states.length) return null;
  return states.reduce((s, x) => s + x.stability, 0) / states.length;
}

/** Livello di una parola: non in archivio, non studiata, in apprendimento, nota (stabilità media ≥ soglia). */
export function knowledgeOf(
  lemmaId: string | null,
  statesByLemma: ReadonlyMap<string, readonly SrsState[]>,
  thresholdDays: number,
): Knowledge {
  if (!lemmaId) return 'unknown';
  const mean = meanStability(statesByLemma.get(lemmaId) ?? []);
  if (mean === null) return 'new';
  return mean >= thresholdDays ? 'known' : 'learning';
}

export function groupStates(states: readonly SrsState[]): Map<string, SrsState[]> {
  const map = new Map<string, SrsState[]>();
  for (const s of states) {
    const list = map.get(s.lemmaId);
    if (list) list.push(s);
    else map.set(s.lemmaId, [s]);
  }
  return map;
}

export interface TextMetadata {
  /** Caratteri cinesi del testo. */
  length: number;
  /** Parole (occorrenze). */
  words: number;
  /** Parole diverse non note: non in archivio o non ancora studiate. */
  newLemmas: number;
  /** Percentuale di occorrenze note (0–100, intera). */
  knownPercent: number;
  /** Livello HSK 3.0 sotto cui (o al quale) cade il 90% delle parole con livello; null = senza stima. */
  estimatedLevel: HskLevel | null;
}

/**
 * Metadati di un testo. Il livello si stima solo se almeno metà delle parole diverse dell'archivio
 * presenti nel testo ha un livello HSK 3.0; altrimenti il testo è «senza stima».
 */
export function textMetadata(
  sentences: readonly Sentence[],
  lemmaById: ReadonlyMap<string, Lemma>,
  statesByLemma: ReadonlyMap<string, readonly SrsState[]>,
  thresholdDays: number,
): TextMetadata {
  const words = sentences.flatMap((s) => s.tokens).filter((t) => t.kind === 'word');
  const length = words.reduce((n, w) => n + [...w.text].length, 0);
  let known = 0;
  const unknownForms = new Set<string>();
  const distinct = new Map<string, Lemma>();
  for (const w of words) {
    const k = knowledgeOf(w.lemmaId, statesByLemma, thresholdDays);
    if (k === 'known') known += 1;
    if (k === 'unknown' || k === 'new') unknownForms.add(w.text);
    const lemma = w.lemmaId ? lemmaById.get(w.lemmaId) : undefined;
    if (lemma) distinct.set(lemma.id, lemma);
  }
  const levels = [...distinct.values()]
    .map((l) => l.hskLevel)
    .filter((l): l is HskLevel => l !== null)
    .sort((a, b) => a - b);
  let estimatedLevel: HskLevel | null = null;
  if (levels.length > 0 && levels.length * 2 >= distinct.size) {
    estimatedLevel = levels[Math.max(0, Math.ceil(levels.length * 0.9) - 1)];
  }
  return {
    length,
    words: words.length,
    newLemmas: unknownForms.size,
    knownPercent: words.length ? Math.round((known * 100) / words.length) : 0,
    estimatedLevel,
  };
}

/** Testo letto come file: titolo dal nome del file, corpo normalizzato (a capo Unix, niente BOM). */
export function textFromFile(name: string, content: string): TextInput {
  const title = name.replace(/\.(txt|md)$/i, '').trim() || name;
  return {
    title,
    body: content
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .trim(),
    source: '',
  };
}

export const TEXT_FILE_ACCEPT = '.txt,.md,text/plain,text/markdown';

export function isTextFileName(name: string): boolean {
  return /\.(txt|md)$/i.test(name);
}

/** Valida i dati di un testo: restituisce la chiave di traduzione dell'errore o null. */
export function validateText(input: TextInput): string | null {
  if (!input.title.trim()) return 'reader.errors.title';
  if (!HAN.test(input.body)) return 'reader.errors.noChinese';
  if (!input.source.trim()) return 'reader.errors.source';
  return null;
}

export type ReadingSuggestion =
  | { kind: 'text'; textId: string; reused: number }
  | { kind: 'examples'; lemmaIds: string[] }
  | null;

/**
 * Testo proposto dopo un ripasso: tra i testi brevi, quello che riusa più lemmi appena ripassati e, a
 * parità, ha meno parole sconosciute (al massimo il 20% delle occorrenze). Senza un testo adatto si
 * propongono le frasi d'esempio dei lemmi ripassati; senza lemmi ripassati, nulla.
 */
export function suggestReading(
  texts: readonly ReadingText[],
  reviewedLemmaIds: readonly string[],
  index: ReadonlyMap<string, Lemma>,
  statesByLemma: ReadonlyMap<string, readonly SrsState[]>,
  lemmasWithExamples: ReadonlySet<string>,
): ReadingSuggestion {
  const reviewed = new Set(reviewedLemmaIds);
  if (!reviewed.size) return null;
  let best: { id: string; reused: number; unknown: number } | null = null;
  for (const text of texts) {
    if (text.archived) continue;
    const sentences = segmentText(text.body, index, text);
    const words = sentences.flatMap((s) => s.tokens).filter((t) => t.kind === 'word');
    const chars = words.reduce((n, w) => n + [...w.text].length, 0);
    if (!words.length || chars > SHORT_TEXT_CHARS) continue;
    const used = new Set(
      words.map((w) => w.lemmaId).filter((id) => id && reviewed.has(id)),
    );
    const unknown = words.filter(
      (w) => knowledgeOf(w.lemmaId, statesByLemma, 0) === 'unknown',
    );
    const unknownShare = unknown.length / words.length;
    if (!used.size || unknownShare > 0.2) continue;
    if (
      !best ||
      used.size > best.reused ||
      (used.size === best.reused && unknownShare < best.unknown)
    ) {
      best = { id: text.id, reused: used.size, unknown: unknownShare };
    }
  }
  if (best) return { kind: 'text', textId: best.id, reused: best.reused };
  const withExamples = reviewedLemmaIds.filter((id) => lemmasWithExamples.has(id));
  return withExamples.length
    ? { kind: 'examples', lemmaIds: [...new Set(withExamples)] }
    : null;
}
