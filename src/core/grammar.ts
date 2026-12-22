// Grammatica (fase 7c): tipi delle schede, verifica degli esercizi in sequenza, stato SRS per struttura.
import { normalizeAnswer } from './production';
import { scheduleReview } from './srs';
import type { Competency, MemoryPhase, Rating, SrsState } from './model';

/** Competenza della grammatica: lo stato è per struttura (tabella `grammarStates`), non per lemma. */
export const GRAMMAR_COMPETENCY = 'grammar' as const;

/** Categorie degli errori grammaticali registrate nella cronologia. */
export const GRAMMAR_ERROR_CATEGORIES = [
  'order',
  'particle',
  'logic',
  'classifier',
] as const;
export type GrammarErrorCategory = (typeof GRAMMAR_ERROR_CATEGORIES)[number];

export interface Bilingual {
  it: string;
  /** Facoltativo: se manca vale l'italiano. */
  en?: string;
}

export interface GrammarExample {
  zh: string;
  pinyin: string;
  tr: Bilingual;
}

export interface ContrastiveExample {
  wrong: string;
  wrongPinyin: string;
  right: string;
  rightPinyin: string;
  note: Bilingual;
}

export interface RecognitionOption {
  zh: string;
  pinyin: string;
  correct: boolean;
}

export interface GrammarCard {
  id: string;
  title: Bilingual;
  pattern: string;
  patternPinyin: string;
  /** Livello HSK 3.0 indicativo (da verificare come il resto della scheda). */
  level: number;
  explanation: Bilingual;
  conditions: Bilingual[];
  register: Bilingual;
  examples: GrammarExample[];
  contrastive: ContrastiveExample[];
  interference: Bilingual;
  /** Parole collegate: si cercano nell'archivio per caratteri. */
  words: string[];
  /** Categoria di errore tipica della struttura. */
  errorCategory: GrammarErrorCategory;
  /** Fonte di riferimento bibliografica (solo citazione, nessun testo copiato). */
  reference: string | null;
  /** «toVerify»: contenuto scritto da Claude Code, da controllare su una fonte. */
  status: 'verified' | 'toVerify';
  recognition: { options: RecognitionOption[] };
  reorder: { segments: string[]; answers: string[]; pinyin: string };
  translation: { source: Bilingual; answers: string[]; pinyin: string };
  /** Ogni gruppo deve comparire almeno con una delle sue forme. */
  production: { prompt: Bilingual; required: string[][]; checklist: Bilingual[] };
}

/**
 * Le 12 schede della fase 7c, che stavano nel codice: nel catalogo conservano l'id di allora, a cui sono legati
 * stati e cronologia.
 */
export const INITIAL_GRAMMAR_IDS = [
  'shi',
  'de-attributivo',
  'classificatori',
  'le',
  'guo',
  'zai-progressivo',
  'ba',
  'bei',
  'bi',
  'yinwei-suoyi',
  'suiran-danshi',
  'jiran-jiu',
] as const;

export const GRAMMAR_STEPS = [
  'recognition',
  'reorder',
  'translation',
  'production',
] as const;
export type GrammarStep = (typeof GRAMMAR_STEPS)[number];

export interface GrammarStepResult {
  step: GrammarStep;
  answer: string;
  correct: boolean;
  category?: GrammarErrorCategory;
  /** Traduzione accettata dallo studente dopo «da verificare». */
  selfAccepted?: boolean;
  /** Produzione libera: gruppi richiesti mancanti e voci dell'autovalutazione spuntate. */
  missing?: string[];
  checklist?: boolean[];
}

export interface GrammarOutcome {
  steps: GrammarStepResult[];
  errors: GrammarErrorCategory[];
}

export type TranslationVerdict =
  | { kind: 'correct' }
  | { kind: 'wrong'; category: GrammarErrorCategory; missing: string[] }
  | { kind: 'check'; expected: string };

const hasHan = (s: string) => /\p{Script=Han}/u.test(s);
const sortedChars = (s: string) => [...s].sort().join('');

/** Gruppi richiesti mancanti nel testo (si riporta la prima forma di ogni gruppo). */
export function missingRequired(text: string, required: string[][]): string[] {
  return required.filter((g) => !g.some((w) => text.includes(w))).map((g) => g.join('/'));
}

export function checkRecognition(card: GrammarCard, index: number): GrammarStepResult {
  const opt = card.recognition.options[index];
  const correct = !!opt?.correct;
  return {
    step: 'recognition',
    answer: opt?.zh ?? '',
    correct,
    ...(correct ? {} : { category: card.errorCategory }),
  };
}

export function checkReorder(card: GrammarCard, order: string[]): GrammarStepResult {
  const answer = order.join('');
  const correct = card.reorder.answers.some(
    (a) => normalizeAnswer(a) === normalizeAnswer(answer),
  );
  return { step: 'reorder', answer, correct, ...(correct ? {} : { category: 'order' }) };
}

/**
 * Traduzione dall'italiano: uguale a una risposta accettata = giusta; mancano le parole della struttura =
 * sbagliata (categoria della scheda); stessi caratteri in ordine diverso = ordine sintattico; altrimenti
 * «da verificare» (decide lo studente, come nella fase 6).
 */
export function checkTranslation(card: GrammarCard, raw: string): TranslationVerdict {
  const answer = normalizeAnswer(raw);
  const accepted = card.translation.answers.map(normalizeAnswer);
  if (answer && accepted.includes(answer)) return { kind: 'correct' };
  const missing = missingRequired(answer, card.production.required);
  if (!answer || !hasHan(answer) || missing.length)
    return { kind: 'wrong', category: card.errorCategory, missing };
  if (accepted.some((a) => sortedChars(a) === sortedChars(answer)))
    return { kind: 'wrong', category: 'order', missing: [] };
  return { kind: 'check', expected: card.translation.answers[0] };
}

/** Produzione libera: serve del cinese e tutti i gruppi richiesti; il resto lo dice l'autovalutazione. */
export function checkProduction(
  card: GrammarCard,
  raw: string,
): { ok: boolean; missing: string[] } {
  const text = raw.trim();
  if (!hasHan(text))
    return { ok: false, missing: card.production.required.map((g) => g.join('/')) };
  const missing = missingRequired(text, card.production.required);
  return { ok: missing.length === 0, missing };
}

/** Categorie di errore della sequenza, senza ripetizioni. */
export function outcomeOf(steps: GrammarStepResult[]): GrammarOutcome {
  const errors = [...new Set(steps.flatMap((s) => (s.category ? [s.category] : [])))];
  return { steps, errors };
}

/** Un errore nella sequenza vale Again (1); senza errori il voto lo sceglie lo studente. */
export function forcedRating(outcome: GrammarOutcome): Rating | null {
  return outcome.steps.some((s) => !s.correct) ? 1 : null;
}

/** Stato di memoria di una struttura: stessi campi FSRS dello stato di un lemma. */
export interface GrammarState {
  id: string;
  structureId: string;
  competency: typeof GRAMMAR_COMPETENCY;
  due: string;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: MemoryPhase;
  lastReview: string | null;
  paramsVersion: string;
  learningSteps: number;
  scheduledDays: number;
  elapsedDays: number;
  createdAt: string;
  updatedAt: string;
}

export interface GrammarReview {
  id: string;
  structureId: string;
  rating: Rating;
  answeredAt: string;
  responseMs: number;
  previousState: GrammarState | null;
  outcome: GrammarOutcome;
}

/** Nuovo stato con lo stesso calcolo della fase 2 (ts-fsrs, senza casualità). */
export function scheduleGrammar(
  previous: GrammarState | null,
  structureId: string,
  rating: Rating,
  now: Date,
  newId: () => string,
): GrammarState {
  const prev = previous
    ? ({ ...previous, lemmaId: structureId, competency: 'recognition' } as SrsState)
    : null;
  const next = scheduleReview(
    prev,
    { lemmaId: structureId, competency: 'recognition' as Competency, newId },
    rating,
    now,
  );
  const { lemmaId: _l, competency: _c, legacyId: _g, ...rest } = next;
  void _l;
  void _c;
  void _g;
  return { ...rest, structureId, competency: GRAMMAR_COMPETENCY };
}

/** Scelte dell'utente: id della scheda → nello studio o no. */
export type GrammarChoices = Record<string, boolean>;

/** Una scheda mai studiata è nello studio se l'utente l'ha scelta; le 12 iniziali lo sono da sole. */
export function isGrammarActive(id: string, choices: GrammarChoices): boolean {
  return choices[id] ?? (INITIAL_GRAMMAR_IDS as readonly string[]).includes(id);
}

/**
 * Strutture da ripassare: prima le scadute, poi quelle mai studiate, per livello. Chi ha già uno stato resta sempre
 * in coda; le altre solo se sono nello studio e non ritirate.
 */
export function grammarQueue(
  cards: (GrammarCard & { retired?: boolean })[],
  states: GrammarState[],
  now: Date,
  choices: GrammarChoices = {},
): GrammarCard[] {
  const byId = new Map(states.map((s) => [s.structureId, s]));
  const due = cards.filter((c) => {
    const s = byId.get(c.id);
    return s && new Date(s.due) <= now;
  });
  const fresh = cards.filter(
    (c) => !byId.has(c.id) && !c.retired && isGrammarActive(c.id, choices),
  );
  const byLevel = (a: GrammarCard, b: GrammarCard) => a.level - b.level;
  return [...due.sort(byLevel), ...fresh.sort(byLevel)];
}

/** Mescola i segmenti in modo deterministico (mai nell'ordine giusto se è possibile evitarlo). */
export function shuffledSegments(segments: string[], seed: number): string[] {
  const out = segments.map((s, i) => ({ s, k: (i * 7919 + seed * 104729) % 9973 }));
  out.sort((a, b) => a.k - b.k);
  const res = out.map((o) => o.s);
  if (res.join('') === segments.join('') && res.length > 1) res.push(res.shift()!);
  return res;
}

/** Testo nella lingua dell'interfaccia (italiano di default). */
export function tr(b: Bilingual, lang: string): string {
  return (lang.startsWith('en') && b.en) || b.it;
}
