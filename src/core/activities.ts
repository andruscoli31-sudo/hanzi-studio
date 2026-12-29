// Attività preparate da un'AI (testi, dialoghi, grammatica, punti deboli): tipi e avanzamento. Non toccano mai FSRS.

export const ACTIVITY_KINDS = ['reading', 'dialogue', 'grammar', 'weakness'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/** Una frase cinese con pinyin e traduzione. */
export interface ActivityLine {
  zh: string;
  pinyin: string;
  it: string;
  /** Dialoghi: chi parla. */
  speaker?: string;
  /** Testi: la frase apre un capoverso nuovo. */
  paragraph?: boolean;
}

export interface GlossaryEntry {
  zh: string;
  pinyin: string;
  it: string;
}

interface QuestionBase {
  id: string;
  /** Domanda in italiano, in cinese o in tutte e due le lingue. */
  it: string;
  zh?: string;
  pinyin?: string;
  explanation: string;
}
export interface ChoiceQuestion extends QuestionBase {
  type: 'choice';
  options: { text: string; pinyin?: string }[];
  /** Posizione della risposta giusta. */
  answer: number;
}
export interface TrueFalseQuestion extends QuestionBase {
  type: 'trueFalse';
  answer: boolean;
  /** Motivazione modello, con cui lo studente confronta la propria. */
  reason: string;
}
export type ActivityQuestion = ChoiceQuestion | TrueFalseQuestion;

export interface ActivityFormula {
  pattern: string;
  pinyin: string;
  explanation: string;
  examples: ActivityLine[];
}

export interface TutorActivity {
  id: string;
  kind: ActivityKind;
  title: { zh: string; pinyin: string; it: string };
  /** Giorno previsto (AAAA-MM-GG) o null: allora vale dal giorno in cui è arrivata. */
  day: string | null;
  minutes: number;
  /** Quale AI l'ha scritta, come dichiarato nel file. */
  ai: string;
  intro: string;
  lines: ActivityLine[];
  formula: ActivityFormula | null;
  glossary: GlossaryEntry[];
  /** Parole dello studente su cui lavora l'attività. */
  words: string[];
  questions: ActivityQuestion[];
  importedAt: string;
  updatedAt: string;
}

export const SELF_GRADES = ['right', 'partly', 'wrong'] as const;
export type SelfGrade = (typeof SELF_GRADES)[number];

export interface ActivityAnswer {
  questionId: string;
  /** Scelta: posizione dell'opzione; vero/falso: 1 o 0. */
  choice: number;
  correct: boolean;
  /** Motivazione scritta dallo studente (vero/falso). */
  reason?: string;
  /** Come lo studente giudica la propria motivazione, con la soluzione davanti. */
  selfGrade?: SelfGrade;
  ms: number;
  answeredAt: string;
}

/** Avanzamento di un'attività: una riga per attività, separata dal contenuto. */
export interface ActivityProgress {
  /** Uguale all'id dell'attività. */
  id: string;
  /** Passo a cui si è arrivati: 0 = lettura, poi una domanda per passo. */
  step: number;
  answers: ActivityAnswer[];
  /** Tempo attivo in millisecondi. */
  ms: number;
  /** Giorno in cui è stata rimandata a più tardi. */
  laterOn: string | null;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export function emptyProgress(id: string, now: string): ActivityProgress {
  return {
    id,
    step: 0,
    answers: [],
    ms: 0,
    laterOn: null,
    startedAt: null,
    completedAt: null,
    updatedAt: now,
  };
}

/** Caratteri cinesi del testo principale (frasi ed esempi). */
export function activityCharacters(a: Pick<TutorActivity, 'lines' | 'formula'>): number {
  return [...a.lines, ...(a.formula?.examples ?? [])].reduce(
    (n, l) => n + (l.zh.match(/\p{Script=Han}/gu)?.length ?? 0),
    0,
  );
}

/** Passi dell'attività: la lettura (o la spiegazione) e una domanda per volta. */
export function stepCount(a: Pick<TutorActivity, 'questions'>): number {
  return 1 + a.questions.length;
}
