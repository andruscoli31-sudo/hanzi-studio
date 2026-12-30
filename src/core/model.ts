// Tipi del modello dati: lemma, frase d'esempio, categoria, tag, audio, ripasso SRS, evento, istantanea dell'archivio.
import type { ActivityProgress, DayRecord, TutorActivity } from './activities';
import type { AiItemRecord } from './aiImport';
import type { CoinMove } from './pond/coins';
import type { DailyPlan } from './pond/goals';
import type { MascotGeneration } from './pond/mascot';
import type { WritingOutcome } from './handwriting';
import type { ProductionOutcome } from './production';
import type { ReadingText } from './reader';
import type { AudioLicense } from './audio';
import type { AudioSource, ListeningOutcome } from './listening';
import type { GrammarReview, GrammarState } from './grammar';

export const PARTS_OF_SPEECH = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'numeral',
  'measure',
  'preposition',
  'conjunction',
  'particle',
  'interjection',
  'phrase',
  'other',
] as const;
export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number];

/** Livelli dell'HSK 3.0 (nove livelli). È l'unica scala dell'app: i livelli HSK 2.0 sono tag `hsk2.0-n`. */
export const HSK_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export type HskLevel = (typeof HSK_LEVELS)[number];

/** Provenienza del livello HSK 3.0: dal backup importato, inserito dall'utente, dalla lista ufficiale o da uno strumento. */
export const HSK_LEVEL_SOURCES = ['backup', 'manual', 'ai', 'list'] as const;
export type HskLevelSource = (typeof HSK_LEVEL_SOURCES)[number];

/** La parola è nella lista ufficiale HSK 3.0 oppure no (R2). */
export const HSK_STATES = ['in lista', 'fuori lista'] as const;
export type HskState = (typeof HSK_STATES)[number];

export interface Lemma {
  /** Identificativo stabile (UUID), mai cambiato. */
  id: string;
  simplified: string;
  /** Pinyin normalizzato con diacritici. */
  pinyin: string;
  /** Pinyin numerico (ü = v, neutro = 5). */
  pinyinNumeric: string;
  /** Pinyin senza toni né spazi, per la ricerca. */
  pinyinPlain: string;
  meaningsIt: string[];
  meaningsEn: string[];
  partOfSpeech: PartOfSpeech | null;
  hskLevel: HskLevel | null;
  /** Provenienza del livello: presente solo se `hskLevel` non è null. */
  hskLevelSource?: HskLevelSource;
  /** Presenza nella lista ufficiale HSK 3.0, calcolata sui caratteri; assente finché la lista non è stata applicata. */
  hskState?: HskState;
  /** Produzione scritta: forme alternative accettate oltre ai caratteri del lemma (non indicizzato). */
  acceptedAnswers?: string[];
  notes: string;
  /** Una sola categoria per lemma (campo diretto, non tabella di collegamento). */
  categoryId: string | null;
  createdAt: string;
  updatedAt: string;
  /** Cancellazione logica. */
  archived: boolean;
  /** Preferito dello studente: segnalazione personale, non entra negli stati SRS. Assente se non impostato. */
  favorite?: boolean;
  /** Id nella vecchia app (Hanzi SRS), per non duplicare a una seconda importazione. Assente per i lemmi nati qui. */
  legacyId?: string;
}

/** Dati modificabili dall'utente per creare o aggiornare un lemma. */
export interface LemmaInput {
  simplified: string;
  pinyin: string;
  meaningsIt: string[];
  meaningsEn: string[];
  partOfSpeech: PartOfSpeech | null;
  hskLevel: HskLevel | null;
  /** Provenienza del livello; se manca vale `manual` (o resta quella di prima se il livello non cambia). */
  hskLevelSource?: HskLevelSource;
  notes: string;
  categoryId: string | null;
  tags: string[];
}

export interface Example {
  id: string;
  lemmaIds: string[];
  chinese: string;
  pinyin: string;
  translationIt: string;
  createdAt: string;
  /** Produzione scritta: traduzioni cinesi alternative accettate per questa frase (non indicizzato). */
  acceptedAnswers?: string[];
  /** Id nella vecchia app, se la frase è stata importata. */
  legacyId?: string;
}

export interface Category {
  id: string;
  name: string;
  parentId: string | null;
  order: number;
}

export interface Tag {
  id: string;
  /** Unico e minuscolo. */
  name: string;
}

export interface LemmaTag {
  lemmaId: string;
  tagId: string;
}

export interface MediaAsset {
  id: string;
  lemmaId: string;
  kind: 'audio';
  mimeType: string;
  name: string;
  size: number;
  blob: Blob;
  createdAt: string;
  /** Frase d'esempio a cui appartiene l'audio (fase 7b); assente = audio della parola. */
  exampleId?: string;
  /** Metadati obbligatori dalla fase 7b: fonte, licenza, parlante (vedi core/audio.ts). */
  source?: string;
  license?: AudioLicense;
  licenseText?: string;
  speaker?: string;
  /** Audio di prima della fase 7b, senza fonte né licenza: escluso dagli esercizi finché non si completano. */
  needsMetadata?: boolean;
}

export type EventType =
  | 'create'
  | 'update'
  | 'archive'
  | 'unarchive'
  | 'purge'
  | 'import'
  | 'export'
  | 'restore'
  | 'backup'
  | 'review.answered'
  | 'review.undone'
  | 'review.confused'
  | 'srs.reset'
  /** Ripasso infinito (fase 6): risposta a una carta non in scadenza. */
  | 'review.extra'
  | 'review.extra.undone'
  /** Produzione scritta (fase 6): lo studente contesta un esito «da verificare». */
  | 'production.contest'
  /** Grammatica (fase 7c): risposta alla sequenza di esercizi di una struttura. */
  | 'grammar.answered'
  /** Contenuti preparati dall'AI: arrivo, risposta a una domanda, fine. Non toccano mai gli stati SRS. */
  | 'activity.imported'
  | 'activity.answered'
  | 'activity.completed'
  /** Lettura finita, dichiarata dallo studente in fondo al testo. */
  | 'text.read'
  /** Obiettivi del giorno, mascotte e monete: mai uno stato SRS. */
  | 'goals.planned'
  | 'goal.completed'
  | 'mascot.born'
  | 'mascot.target'
  | 'mascot.renamed'
  | 'mascot.form'
  | 'coins.moved'
  /** Relazioni salvate (sinonimi, contrari, derivati, confusi): creazione e archiviazione logica. */
  | 'relation.create'
  | 'relation.archive'
  /** Parole esterne (fase 8): importate dalla fonte, e salvate come bozza. */
  | 'external.import'
  | 'external.save'
  /** Sincronizzazione: la stessa riga nata su due dispositivi è stata unita (il contenuto tolto è nel payload). */
  | 'merge';

export type EntityType =
  | 'lemma'
  | 'example'
  | 'category'
  | 'tag'
  | 'media'
  | 'archive'
  | 'review'
  /** Testi del lettore (fase 7a). */
  | 'text'
  /** Strutture grammaticali (fase 7c). */
  | 'grammar'
  /** Contenuti preparati dall'AI. */
  | 'activity'
  /** Obiettivi del giorno, mascotte e monete. */
  | 'day'
  | 'mascot'
  | 'coins'
  /** Relazioni salvate tra lemmi. */
  | 'relation'
  /** Parole esterne (fase 8). */
  | 'externalWord';

/** Tipi di relazione salvata tra due lemmi (la rete calcolata è in core/relations.ts). */
export const SAVED_RELATION_KINDS = [
  'synonym',
  'antonym',
  'derived',
  'confusable',
  'related',
  'hypernym',
  'hyponym',
  'coordinate',
] as const;
export type SavedRelationKind = (typeof SAVED_RELATION_KINDS)[number];

/**
 * Relazione salvata tra due lemmi. Archiviazione logica: `archived` resta, e ogni modifica scrive un evento.
 * `source` dice da dove viene: `manual` per l'utente, oppure il nome del dataset importato.
 */
export interface LemmaRelation {
  id: string;
  fromId: string;
  toId: string;
  kind: SavedRelationKind;
  source: string;
  createdAt: string;
  archived: boolean;
}

/**
 * Parola esterna (fase 8): una parola della fonte che non è ancora nell'archivio. Serve come nodo della rete.
 * Non è un lemma: salvarla crea una bozza (`savedLemmaId`). Le relazioni la citano con l'id `ext:<id>`.
 */
export interface ExternalWord {
  id: string;
  simplified: string;
  pinyin: string;
  /** Significato nella lingua della fonte (non tradotto). */
  gloss: string;
  hskLevel: HskLevel | null;
  source: string;
  createdAt: string;
  archived: boolean;
  /** Id del lemma creato salvando la parola (la bozza). Assente finché non è salvata. */
  savedLemmaId?: string;
}

export interface ArchiveEvent {
  id: string;
  type: EventType;
  entityType: EntityType;
  entityId: string;
  payload: unknown;
  createdAt: string;
  deviceId: string;
}

/** Le cinque competenze della fase 2: ognuna ha uno stato di memoria separato per ogni lemma. */
export const COMPETENCIES = [
  'recognition', // carattere → significato
  'recall', // significato → carattere
  'listening', // audio → parola
  'pinyin', // parola → pinyin con toni
  'cloze', // frase con lacuna
  'writing', // significato → scrittura a mano, tratto per tratto (fase 5)
  'production', // produzione scritta in forma testuale: traduzione, completamento, dal significato (fase 6)
] as const;
export type Competency = (typeof COMPETENCIES)[number];

/** Valutazione dopo ogni risposta: Again = 1, Hard = 2, Good = 3, Easy = 4. */
export type Rating = 1 | 2 | 3 | 4;

/** Stato della carta secondo FSRS: 0 nuova, 1 in apprendimento, 2 in ripasso, 3 in riapprendimento. */
export type MemoryPhase = 0 | 1 | 2 | 3;

/** Stato di memoria di un lemma in una competenza (uno per coppia). Esiste solo dopo la prima risposta. */
export interface SrsState {
  id: string;
  lemmaId: string;
  competency: Competency;
  /** Prossimo ripasso (ISO). */
  due: string;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: MemoryPhase;
  lastReview: string | null;
  /** Versione dei parametri dell'algoritmo, per poter ricalcolare la storia. */
  paramsVersion: string;
  /** Campi interni di FSRS necessari per il calcolo successivo. */
  learningSteps: number;
  scheduledDays: number;
  elapsedDays: number;
  /** Data della prima risposta: serve a contare i lemmi introdotti oggi. */
  createdAt: string;
  updatedAt: string;
  /** Id nella vecchia app, se lo stato è stato importato (si conserva anche dopo i ripassi successivi). */
  legacyId?: string;
}

/** Valori originali di una risposta importata dalla vecchia app, salvati come sono, senza interpretarli. */
export interface LegacyReviewData {
  source: string;
  k: unknown;
  g: unknown;
  ok: unknown;
  n: unknown;
}

/** Una risposta dello studente. `previousState` serve per l'annullamento (null = prima risposta). */
export interface ReviewRecord {
  id: string;
  lemmaId: string;
  competency: Competency;
  rating: Rating;
  answeredAt: string;
  responseMs: number;
  sessionId: string | null;
  previousState: SrsState | null;
  /** Id nella vecchia app, se la risposta è stata importata. */
  legacyId?: string;
  /** Campi originali del log della vecchia app (tipo k, voto g, esito ok, n). */
  legacy?: LegacyReviewData;
  /** Esito della scrittura a mano (solo conteggi e candidati, mai i tratti). Non indicizzato. */
  writing?: WritingOutcome;
  /** Esito della produzione scritta (fase 6): tipo di esercizio, risposta, verdetto. Non indicizzato. */
  production?: ProductionOutcome;
  /** Esito dell'ascolto (fase 7b): scelta o dettato, risposta, tipo di errore, velocità. Non indicizzato. */
  listening?: ListeningOutcome;
  /** Fonte del suono, solo per l'ascolto. Assente nelle risposte di prima: la fonte è sconosciuta. Non indicizzato. */
  audioSource?: AudioSource;
  /** Id della parola scritta, o indicata dallo studente, al posto di quella giusta. Non indicizzato. */
  confusedWith?: string;
  /** Codice del giro di accoppiamento, uguale per tutte le sue risposte. Non indicizzato. */
  roundId?: string;
}

/** 'extra' = ripasso infinito (fase 6). */
export type SessionMode = 'today' | 'train' | 'extra';

export interface StudySession {
  id: string;
  startedAt: string;
  endedAt: string | null;
  plannedCount: number;
  completedCount: number;
  mode: SessionMode;
}

export interface SettingEntry {
  key: string;
  value: unknown;
}

/** Tabelle contenute in un backup, nell'ordine in cui si mostrano. */
export const ARCHIVE_TABLES = [
  'lemmas',
  'examples',
  'categories',
  'tags',
  'lemmaTags',
  'mediaAssets',
  'events',
  'srsStates',
  'reviews',
  'sessions',
  'texts',
  'grammarStates',
  'grammarReviews',
  'lemmaRelations',
  'externalWords',
  'aiItems',
  'activities',
  'activityProgress',
  'days',
  'dailyPlans',
  'mascots',
  'coinMoves',
  'settings',
] as const;
export type ArchiveTable = (typeof ARCHIVE_TABLES)[number];

/** Istantanea completa dell'archivio, usata per export JSON, backup e ripristino. */
export interface ArchiveSnapshot {
  format: 'hanzi-studio-archive';
  /** 1 = fino all'app 0.8; 2 = con conteggi, checksum, materiali dell'IA e preferenze (core/archiveBackup.ts). */
  formatVersion: 1 | 2;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  /** Solo nel formato 1: il formato 2 non dice da quale dispositivo viene il file. */
  deviceId?: string;
  /** Righe per tabella (formato 2). */
  counts?: Partial<Record<ArchiveTable, number>>;
  /** SHA-256 di tutto il resto del backup (formato 2). */
  checksum?: string;
  data: {
    lemmas: Lemma[];
    examples: Example[];
    categories: Category[];
    tags: Tag[];
    lemmaTags: LemmaTag[];
    /** Audio: di norma solo i metadati; i file in base64 solo nell'export «con gli audio» e nelle copie di sicurezza. */
    mediaAssets: (Omit<MediaAsset, 'blob'> & { dataBase64?: string })[];
    events: ArchiveEvent[];
    /** Ripasso (fase 2): assenti nei backup fatti con le versioni precedenti. */
    srsStates?: SrsState[];
    reviews?: ReviewRecord[];
    sessions?: StudySession[];
    /** Testi del lettore (fase 7a): assenti nei backup delle versioni precedenti. */
    texts?: ReadingText[];
    grammarStates?: GrammarState[];
    grammarReviews?: GrammarReview[];
    /** Relazioni salvate (fase rete, passo 2): assenti nei backup delle versioni precedenti. */
    lemmaRelations?: LemmaRelation[];
    externalWords?: ExternalWord[];
    /** Materiali creati dall'IA (formato 2). */
    aiItems?: AiItemRecord[];
    /** Contenuti dell'AI, risposte e giorni (schema 13): assenti nei backup delle versioni precedenti. */
    activities?: TutorActivity[];
    activityProgress?: ActivityProgress[];
    days?: DayRecord[];
    /** Obiettivi del giorno, mascotte e registro delle monete (schema 14). */
    dailyPlans?: DailyPlan[];
    mascots?: MascotGeneration[];
    coinMoves?: CoinMove[];
    /** Solo le chiavi classificate come preferenze (formato 2, core/settingsClassification.ts). */
    settings?: SettingEntry[];
  };
}

/** Normalizza un nome di tag: minuscolo, spazi compattati. */
export function normalizeTagName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}
