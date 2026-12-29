// Costruzione degli esercizi: opzioni sbagliate tratte da lemmi reali dello stesso gruppo e frase con lacuna.
import type { Competency, Example, Lemma, MediaAsset } from './model';
import { hasAudioMeta } from './audio';
import { SPOKEN_SENTENCE_MAX, listeningKind } from './listening';
import type { DictationTarget, ListeningKind } from './listening';
import { buildProductionExercise } from './production';
import type { ProductionExercise } from './production';

export interface ExerciseOption {
  lemmaId: string;
  /** Testo mostrato: caratteri oppure pinyin, secondo la modalità. */
  label: string;
  correct: boolean;
  lemma: Lemma;
}

export interface Exercise {
  competency: Competency;
  lemma: Lemma;
  /** "reveal": si rivela la risposta e ci si valuta; "choice": si sceglie tra le opzioni (con rivelazione opzionale). */
  kind: 'reveal' | 'choice';
  options: ExerciseOption[];
  /** Frase con lacuna: pezzi di testo tra cui c'è la lacuna (tra un pezzo e il successivo). */
  cloze: { segments: string[]; example: Example } | null;
  /** Produzione scritta (fase 6): esercizio testuale da digitare. */
  production?: ProductionExercise | null;
  /** Ascolto (fase 7b): audio da ascoltare e, per il dettato, il testo atteso. */
  listening?: ListeningExercise | null;
}

export interface ListeningExercise {
  kind: ListeningKind;
  /** File importato dall'utente, oppure null: legge la voce sintetica del dispositivo. */
  asset: MediaAsset | null;
  /** true = audio di una frase d'esempio (dettato della frase). */
  sentence: boolean;
  example: Example | null;
  target: DictationTarget;
}

/**
 * Esercizio di ascolto: alterna scelta (serve l'audio della parola) e dettato (frase con audio, se c'è,
 * altrimenti la parola). Gli audio importati con fonte e licenza hanno la precedenza; senza, si usa la
 * registrazione dell'app (`recorded`) o la voce del dispositivo (`spoken`). Null se non c'è né l'uno né l'altra.
 */
export function buildListening(
  lemma: Lemma,
  audio: readonly MediaAsset[],
  examples: readonly Example[],
  rotation: number,
  spoken = false,
  recorded = false,
): ListeningExercise | null {
  const usable = audio.filter((a) => hasAudioMeta(a) && !a.needsMetadata);
  const word = usable.filter((a) => !a.exampleId);
  const sentences = usable
    .map((a) => ({ a, ex: examples.find((e) => e.id === a.exampleId) }))
    .filter((x): x is { a: MediaAsset; ex: Example } => !!x.ex);
  let kind = listeningKind(rotation);
  if (kind === 'choice' && !word.length) kind = 'dictation';
  if (kind === 'dictation' && sentences.length) {
    const { a, ex } = sentences[Math.floor(rotation / 2) % sentences.length];
    return {
      kind,
      asset: a,
      sentence: true,
      example: ex,
      target: { chinese: ex.chinese, pinyin: ex.pinyin },
    };
  }
  // Le registrazioni sono di parole: le frasi si dettano solo se c'è la voce del dispositivo.
  if (!word.length)
    return spoken || recorded
      ? spokenListening(lemma, spoken ? examples : [], rotation)
      : null;
  return {
    kind,
    asset: word[word.length - 1],
    sentence: false,
    example: null,
    target: { chinese: lemma.simplified, pinyin: lemma.pinyin },
  };
}

/** Ascolto con la voce del dispositivo: scelta, dettato della parola e, più avanti, di una frase breve. */
function spokenListening(
  lemma: Lemma,
  examples: readonly Example[],
  rotation: number,
): ListeningExercise {
  const kind = listeningKind(rotation);
  const short = examples.filter(
    (e) => e.pinyin.trim() && [...e.chinese].length <= SPOKEN_SENTENCE_MAX,
  );
  if (kind === 'dictation' && rotation % 4 === 3 && short.length) {
    const ex = short[Math.floor(rotation / 4) % short.length];
    return {
      kind,
      asset: null,
      sentence: true,
      example: ex,
      target: { chinese: ex.chinese, pinyin: ex.pinyin },
    };
  }
  return {
    kind,
    asset: null,
    sentence: false,
    example: null,
    target: { chinese: lemma.simplified, pinyin: lemma.pinyin },
  };
}

export const OPTION_COUNT = 4;

/** Generatore pseudo-casuale con seme (mulberry32): le prove sono ripetibili. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Numero stabile dal testo (per dare un seme a ogni esercizio). */
export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Testo dell'opzione per la modalità: pinyin con toni per "pinyin", altrimenti i caratteri. */
export function optionLabel(competency: Competency, lemma: Lemma): string {
  return competency === 'pinyin' ? lemma.pinyin : lemma.simplified;
}

/**
 * Sceglie le opzioni sbagliate tra i lemmi dell'archivio. Prima quelli dello stesso livello HSK e della
 * stessa categoria, poi quelli con una delle due cose in comune (a parità, la stessa parte del discorso).
 * Solo se i lemmi di questo gruppo non bastano si ripiega sugli altri.
 */
export function pickDistractors(
  target: Lemma,
  pool: readonly Lemma[],
  competency: Competency,
  rng: () => number,
  count = OPTION_COUNT - 1,
): Lemma[] {
  const targetLabel = optionLabel(competency, target);
  const seen = new Set<string>([targetLabel]);
  const tiers: Lemma[][] = [[], [], []];
  for (const l of pool) {
    if (l.id === target.id || l.archived) continue;
    // Stessi caratteri o stesso pinyin della risposta: l'opzione sarebbe ambigua.
    if (optionLabel(competency, l) === targetLabel) continue;
    // Ascolto: una parola che suona uguale sarebbe una seconda risposta giusta.
    if (competency === 'listening' && l.pinyinNumeric === target.pinyinNumeric) continue;
    if (competency === 'pinyin' ? false : l.simplified === target.simplified) continue;
    const sameHsk = target.hskLevel !== null && l.hskLevel === target.hskLevel;
    const sameCat = target.categoryId !== null && l.categoryId === target.categoryId;
    tiers[sameHsk && sameCat ? 0 : sameHsk || sameCat ? 1 : 2].push(l);
  }
  const picked: Lemma[] = [];
  for (const tier of tiers) {
    // Dentro il gruppo, prima la stessa parte del discorso, poi in ordine casuale.
    const shuffled = shuffle(tier, rng);
    const samePos = shuffled.filter(
      (l) => l.partOfSpeech && l.partOfSpeech === target.partOfSpeech,
    );
    const rest = shuffled.filter(
      (l) => !(l.partOfSpeech && l.partOfSpeech === target.partOfSpeech),
    );
    for (const l of [...samePos, ...rest]) {
      if (picked.length >= count) break;
      const label = optionLabel(competency, l);
      if (seen.has(label)) continue;
      seen.add(label);
      picked.push(l);
    }
    if (picked.length >= count) break;
  }
  return picked;
}

/** Spezza la frase attorno alla parola: tra un pezzo e il successivo va la lacuna. Null se la parola non c'è. */
export function clozeSegments(chinese: string, word: string): string[] | null {
  if (!word || !chinese.includes(word)) return null;
  return chinese.split(word);
}

/** Prima frase d'esempio che contiene la parola (per ruotare le frasi si passa un indice). */
export function pickClozeExample(
  examples: readonly Example[],
  lemma: Lemma,
  rotation = 0,
): Example | null {
  const usable = examples.filter((e) => clozeSegments(e.chinese, lemma.simplified));
  return usable.length ? usable[rotation % usable.length] : null;
}

export interface BuildExerciseInput {
  competency: Competency;
  lemma: Lemma;
  /** Lemmi tra cui scegliere le opzioni sbagliate. */
  pool: readonly Lemma[];
  /** Frasi d'esempio del lemma (servono per la frase con lacuna). */
  examples?: readonly Example[];
  rng: () => number;
  /** Per ruotare le frasi tra una risposta e l'altra. */
  rotation?: number;
  /** Audio del lemma (fase 7b), per l'ascolto. */
  audio?: readonly MediaAsset[];
  /** Ascolto senza audio importato: si può usare la voce sintetica del dispositivo. */
  spoken?: boolean;
  /** La parola ha una registrazione distribuita con l'app. */
  recorded?: boolean;
}

export function buildExercise(input: BuildExerciseInput): Exercise {
  const { competency, lemma, pool, rng } = input;
  let cloze: Exercise['cloze'] = null;
  if (competency === 'cloze' || competency === 'recall') {
    const example = pickClozeExample(input.examples ?? [], lemma, input.rotation ?? 0);
    const segments = example ? clozeSegments(example.chinese, lemma.simplified) : null;
    if (example && segments) cloze = { segments, example };
  }
  if (competency === 'recognition' || (competency === 'cloze' && !cloze)) {
    return { competency, lemma, kind: 'reveal', options: [], cloze };
  }
  // Scrittura: nessuna opzione, si scrive il carattere (verifica tratto per tratto nell'area di scrittura).
  if (competency === 'writing')
    return { competency, lemma, kind: 'reveal', options: [], cloze };
  // Produzione scritta: si digita la risposta (traduzione, completamento senza opzioni, dal significato).
  if (competency === 'production') {
    const production = buildProductionExercise(
      lemma,
      input.examples ?? [],
      input.rotation ?? 0,
    );
    return { competency, lemma, kind: 'reveal', options: [], cloze, production };
  }
  let listening: ListeningExercise | null = null;
  if (competency === 'listening') {
    listening = buildListening(
      lemma,
      input.audio ?? [],
      input.examples ?? [],
      input.rotation ?? 0,
      input.spoken,
      input.recorded,
    );
    if (listening && !listening.sentence)
      listening.target.homophones = pool
        .filter(
          (l) =>
            l.id !== lemma.id && !l.archived && l.pinyinNumeric === lemma.pinyinNumeric,
        )
        .map((l) => l.simplified);
    if (!listening || listening.kind === 'dictation')
      return { competency, lemma, kind: 'reveal', options: [], cloze, listening };
  }
  const wrong = pickDistractors(lemma, pool, competency, rng);
  // Con meno di una alternativa non c'è scelta: si ripiega sulla rivelazione.
  if (wrong.length < 1) {
    // Ascolto senza alternative: si passa al dettato della parola.
    if (listening) listening = { ...listening, kind: 'dictation' };
    return { competency, lemma, kind: 'reveal', options: [], cloze, listening };
  }
  const options = shuffle(
    [
      { lemmaId: lemma.id, label: optionLabel(competency, lemma), correct: true, lemma },
      ...wrong.map((l) => ({
        lemmaId: l.id,
        label: optionLabel(competency, l),
        correct: false,
        lemma: l,
      })),
    ],
    rng,
  );
  return { competency, lemma, kind: 'choice', options, cloze, listening };
}
