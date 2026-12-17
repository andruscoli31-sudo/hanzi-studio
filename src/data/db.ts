// Database locale IndexedDB gestito con Dexie: tabelle, indici e versione dello schema.
import Dexie from 'dexie';
import type { Table } from 'dexie';
import {
  upgradeV3toV4,
  upgradeV4toV5,
  upgradeV5toV6,
  upgradeV6toV7,
  upgradeV7toV8,
} from './migrations';
import type { GrammarReview, GrammarState } from '../core/grammar';
import type { ReadingText } from '../core/reader';
import type {
  ArchiveEvent,
  Category,
  Example,
  Lemma,
  LemmaTag,
  MediaAsset,
  ReviewRecord,
  SettingEntry,
  SrsState,
  StudySession,
  Tag,
} from '../core/model';

export const DB_NAME = 'hanzi-studio';

/** Versione attuale dello schema. Ogni modifica futura aggiunge una versione in migrations.ts. */
export const SCHEMA_VERSION = 8;

/**
 * Schema versione 1. Il primo campo è la chiave primaria; gli altri sono indici.
 * Nota: "archived" (booleano) non è indicizzabile in IndexedDB e si filtra in memoria.
 */
export const SCHEMA_V1 = {
  lemmas:
    'id, simplified, pinyinPlain, [simplified+pinyinNumeric], categoryId, hskLevel, createdAt, updatedAt',
  examples: 'id, *lemmaIds, createdAt',
  categories: 'id, name, parentId, order',
  tags: 'id, &name',
  lemmaTags: '[lemmaId+tagId], lemmaId, tagId',
  mediaAssets: 'id, lemmaId, createdAt',
  events: 'id, type, entityId, createdAt',
  settings: 'key',
} as const;

/**
 * Schema versione 3 (fase 2): aggiunge il ripasso SRS senza toccare le tabelle esistenti.
 * - srsStates: uno stato per coppia lemma-competenza (indice univoco composto).
 * - reviews: storico di ogni risposta (serve anche per l'annullamento).
 * - sessions: le sessioni di studio.
 * La versione 2 non è mai stata pubblicata con modifiche: è tenuta identica alla 1 per far coincidere
 * il numero dello schema con quello previsto dalla specifica della fase.
 */
export const SCHEMA_V3 = {
  ...SCHEMA_V1,
  srsStates: 'id, &[lemmaId+competency], lemmaId, due',
  reviews: 'id, lemmaId, [lemmaId+competency], answeredAt, sessionId',
  sessions: 'id, startedAt',
} as const;

/**
 * Schema versione 4 (fase 4): indice `legacyId` su lemmi, frasi, stati e risposte, per l'import da Hanzi SRS.
 * Il campo è facoltativo: le righe esistenti non lo hanno e restano fuori dall'indice (vedi migrations.ts).
 */
export const SCHEMA_V4 = {
  ...SCHEMA_V3,
  lemmas: `${SCHEMA_V3.lemmas}, legacyId`,
  examples: `${SCHEMA_V3.examples}, legacyId`,
  srsStates: `${SCHEMA_V3.srsStates}, legacyId`,
  reviews: `${SCHEMA_V3.reviews}, legacyId`,
} as const;

/**
 * Schema versione 5 (fase 5): stessi indici della 4. La versione esiste per la migrazione dei dati al
 * modello HSK 3.0 (livelli 2.0 → tag `hsk2.0-n`, vedi upgradeV4toV5 e docs/modello-hsk.md).
 */
export const SCHEMA_V5 = SCHEMA_V4;

/**
 * Schema versione 6 (fase 7a): tabella `texts` per i testi del lettore (indice sulla data di modifica).
 */
export const SCHEMA_V6 = {
  ...SCHEMA_V5,
  texts: 'id, updatedAt',
} as const;

/**
 * Schema versione 7 (fase 7b, ascolto): indice `exampleId` sugli audio (audio delle frasi). Gli audio
 * di prima ricevono `needsMetadata` (vedi upgradeV6toV7).
 */
export const SCHEMA_V7 = {
  ...SCHEMA_V6,
  mediaAssets: 'id, lemmaId, exampleId, createdAt',
} as const;

/** Schema versione 8 (fase 7c): stato SRS per struttura grammaticale e cronologia delle risposte. */
export const SCHEMA_V8 = {
  ...SCHEMA_V7,
  grammarStates: 'id, &structureId, due',
  grammarReviews: 'id, structureId, answeredAt',
} as const;

export class HanziDb extends Dexie {
  lemmas!: Table<Lemma, string>;
  examples!: Table<Example, string>;
  categories!: Table<Category, string>;
  tags!: Table<Tag, string>;
  lemmaTags!: Table<LemmaTag, [string, string]>;
  mediaAssets!: Table<MediaAsset, string>;
  events!: Table<ArchiveEvent, string>;
  settings!: Table<SettingEntry, string>;
  srsStates!: Table<SrsState, string>;
  reviews!: Table<ReviewRecord, string>;
  sessions!: Table<StudySession, string>;
  texts!: Table<ReadingText, string>;
  grammarStates!: Table<GrammarState, string>;
  grammarReviews!: Table<GrammarReview, string>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores(SCHEMA_V1);
    this.version(2).stores(SCHEMA_V1);
    this.version(3).stores(SCHEMA_V3);
    this.version(4).stores(SCHEMA_V4).upgrade(upgradeV3toV4);
    this.version(5).stores(SCHEMA_V5).upgrade(upgradeV4toV5);
    this.version(6).stores(SCHEMA_V6).upgrade(upgradeV5toV6);
    this.version(7).stores(SCHEMA_V7).upgrade(upgradeV6toV7);
    this.version(8).stores(SCHEMA_V8).upgrade(upgradeV7toV8);
  }
}
