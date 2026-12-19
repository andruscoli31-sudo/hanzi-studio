// Produzione scritta (fase 6): esercizi testuali, normalizzazione delle risposte e valutazione senza AI.
import { clozeSegments } from './exercises';
import type { Example, Lemma } from './model';
import { parsePinyin, pinyinToNumeric } from './pinyin';

/** Tipi di esercizio: traduzione di una frase, completamento senza opzioni, parola dal significato. */
export const PRODUCTION_KINDS = ['translate', 'complete', 'fromMeaning'] as const;
export type ProductionKind = (typeof PRODUCTION_KINDS)[number];

export interface ProductionExercise {
  kind: ProductionKind;
  lemma: Lemma;
  /** Frase usata (traduzione e completamento). */
  example: Example | null;
  /** Completamento: pezzi della frase tra cui va la parola. */
  segments: string[] | null;
  /** Risposte accettate, già normalizzate. */
  accepted: string[];
}

/** Errori che il sistema sa riconoscere con certezza (specifica: prima il significato, poi il resto). */
export type ProductionErrorKind = 'meaning' | 'character' | 'pinyin';

export type ProductionReason =
  | 'empty'
  | 'otherWord' // significato: un'altra parola dell'archivio
  | 'homophone' // carattere: stessa lettura, altri caratteri
  | 'oneChar' // carattere: un solo carattere diverso
  | 'pinyinOnly' // pinyin: pinyin giusto, ma senza caratteri
  | 'tones'; // pinyin: suoni giusti, toni sbagliati

export type ProductionVerdict =
  | { verdict: 'correct' }
  | {
      verdict: 'wrong';
      errorKind: ProductionErrorKind | null;
      reason: ProductionReason;
      /** Parola dell'archivio scritta al posto di quella attesa, o caratteri coinvolti. */
      other?: { written: string; expected: string; lemmaId?: string };
    }
  | { verdict: 'unverified' };

/** Esito salvato nella risposta (campo facoltativo, non indicizzato). */
export interface ProductionOutcome {
  kind: ProductionKind;
  answer: string;
  verdict: ProductionVerdict['verdict'];
  errorKind?: ProductionErrorKind | null;
  reason?: ProductionReason;
  /** Vero se lo studente ha contestato un esito «da verificare». */
  contested?: boolean;
}

const PUNCT = /[\s\p{P}\p{S}·・]/gu;
const hasHan = (s: string) => /\p{Script=Han}/u.test(s);

/**
 * Normalizza una risposta: forma di compatibilità (larghezza piena → normale), minuscole, senza spazi
 * né punteggiatura (cinese o occidentale). Il pinyin con i segni diacritici diventa numerico.
 */
export function normalizeAnswer(raw: string): string {
  const s = raw.normalize('NFKC').toLowerCase().trim();
  if (!s) return '';
  if (!hasHan(s)) {
    const p = parsePinyin(s);
    if (p.valid && p.tokens.some((t) => t.kind === 'syllable'))
      return pinyinToNumeric(s).replace(PUNCT, '').toLowerCase();
  }
  return s.replace(PUNCT, '');
}

/** Una frase ha una traduzione italiana da mostrare. */
const hasTranslation = (e: Example) => e.translationIt.trim() !== '';

/** Esercizi possibili per il lemma: con una frase che contiene la parola, anche traduzione e completamento. */
export function availableKinds(
  lemma: Lemma,
  examples: readonly Example[],
): ProductionKind[] {
  const usable = examples.some((e) => clozeSegments(e.chinese, lemma.simplified));
  // «Traduci» serve una frase con la sua traduzione: senza, la scheda non ha niente da tradurre.
  const translatable = examples.some(
    (e) => clozeSegments(e.chinese, lemma.simplified) && hasTranslation(e),
  );
  if (!usable) return ['fromMeaning'];
  return translatable
    ? ['fromMeaning', 'complete', 'translate']
    : ['fromMeaning', 'complete'];
}

/** Costruisce l'esercizio; `rotation` (per esempio il numero di ripassi) fa ruotare tipo e frase. */
export function buildProductionExercise(
  lemma: Lemma,
  examples: readonly Example[],
  rotation = 0,
): ProductionExercise {
  const kinds = availableKinds(lemma, examples);
  const kind = kinds[rotation % kinds.length];
  const word = [lemma.simplified, ...(lemma.acceptedAnswers ?? [])];
  if (kind === 'fromMeaning') {
    return { kind, lemma, example: null, segments: null, accepted: uniqNorm(word) };
  }
  const usable = examples.filter(
    (e) =>
      clozeSegments(e.chinese, lemma.simplified) &&
      (kind !== 'translate' || hasTranslation(e)),
  );
  const example = usable[Math.floor(rotation / kinds.length) % usable.length];
  if (kind === 'complete') {
    return {
      kind,
      lemma,
      example,
      segments: clozeSegments(example.chinese, lemma.simplified),
      accepted: uniqNorm(word),
    };
  }
  return {
    kind,
    lemma,
    example,
    segments: null,
    accepted: uniqNorm([example.chinese, ...(example.acceptedAnswers ?? [])]),
  };
}

const uniqNorm = (xs: readonly string[]) => [
  ...new Set(xs.map(normalizeAnswer).filter(Boolean)),
];

/** Quanti caratteri diversi, a parità di lunghezza (altrimenti Infinity). */
function charDiff(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  if (x.length !== y.length) return Infinity;
  return x.reduce((n, c, i) => n + (c === y[i] ? 0 : 1), 0);
}

/**
 * Valuta una risposta. Restituisce un errore solo quando è certo; altrimenti «da verificare»:
 * - giusta se coincide (normalizzata) con una risposta accettata;
 * - pinyin: risposta in pinyin con i suoni del lemma (toni giusti o sbagliati) dove servono i caratteri;
 * - significato: i caratteri di un'altra parola dell'archivio, con un'altra lettura;
 * - carattere: un'altra parola con la stessa lettura (omofono), o un solo carattere diverso.
 */
export function evaluateProduction(
  answer: string,
  ex: ProductionExercise,
  archive: readonly Lemma[],
): ProductionVerdict {
  const n = normalizeAnswer(answer);
  if (!n) return { verdict: 'wrong', errorKind: null, reason: 'empty' };
  if (ex.accepted.includes(n)) return { verdict: 'correct' };
  const target = ex.lemma;
  const wordKind = ex.kind !== 'translate';

  if (!hasHan(n)) {
    if (!wordKind) return { verdict: 'unverified' };
    const numeric = normalizeAnswer(target.pinyinNumeric || target.pinyin);
    if (numeric && n === numeric)
      return { verdict: 'wrong', errorKind: 'pinyin', reason: 'pinyinOnly' };
    if (
      target.pinyinPlain &&
      n.replace(/[0-9]/g, '').replace(/v/g, 'u') === target.pinyinPlain
    )
      return { verdict: 'wrong', errorKind: 'pinyin', reason: 'tones' };
    return { verdict: 'unverified' };
  }

  if (wordKind) {
    const other = archive.find(
      (l) => l.id !== target.id && !l.archived && normalizeAnswer(l.simplified) === n,
    );
    if (other) {
      const sameSound =
        other.pinyinNumeric &&
        target.pinyinNumeric &&
        other.pinyinNumeric.toLowerCase() === target.pinyinNumeric.toLowerCase();
      return {
        verdict: 'wrong',
        errorKind: sameSound ? 'character' : 'meaning',
        reason: sameSound ? 'homophone' : 'otherWord',
        other: {
          written: other.simplified,
          expected: target.simplified,
          lemmaId: other.id,
        },
      };
    }
  }
  // Un solo carattere diverso da una risposta accettata (anche in una frase): errore di carattere.
  for (const acc of ex.accepted) {
    if (charDiff(n, acc) === 1) {
      const i = [...n].findIndex((c, k) => c !== [...acc][k]);
      return {
        verdict: 'wrong',
        errorKind: 'character',
        reason: 'oneChar',
        other: { written: [...n][i], expected: [...acc][i] },
      };
    }
  }
  return { verdict: 'unverified' };
}

/** Forma da aggiungere alle alternative dopo una contestazione (com'è stata scritta, senza spazi ai lati). */
export function contestedForm(answer: string): string {
  return answer.normalize('NFKC').trim();
}
