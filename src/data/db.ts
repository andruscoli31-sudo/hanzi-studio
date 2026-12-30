// Database locale IndexedDB gestito con Dexie: tabelle, indici e versione dello schema.
import type { ActivityProgress, DayRecord, TutorActivity } from '../core/activities';
import type { AiItemRecord } from '../core/aiImport';
import type { CoinMove } from '../core/pond/coins';
import type { DailyPlan } from '../core/pond/goals';
import type { MascotGeneration } from '../core/pond/mascot';
import Dexie from 'dexie';
import type { PromiseExtended, Table } from 'dexie';
import { loadHskIndex } from './hskList';
import { backupBeforeMigration } from './preMigrationBackup';
import {
  upgradeV3toV4,
  upgradeV4toV5,
  upgradeV5toV6,
  upgradeV6toV7,
  upgradeV7toV8,
  upgradeV8toV9,
} from './migrations';
import type { GrammarReview, GrammarState } from '../core/grammar';
import type { ReadingText } from '../core/reader';
import type {
  ArchiveEvent,
  Category,
  LemmaRelation,
  ExternalWord,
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
export const SCHEMA_VERSION = 14;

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

/**
 * Schema versione 9 (R2): stessi indici della 8. La versione esiste per la migrazione dei dati alla lista
 * HSK 3.0 (`hskState` e livello di ogni lemma, vedi upgradeV8toV9): i nuovi campi non sono indicizzati.
 */
export const SCHEMA_V9 = SCHEMA_V8;

/** Schema versione 10: materiale creato dall'IA (testi, frasi, esercizi, grammatica, etimologia, curiosità). Tabella nuova, nessuna migrazione. */
export const SCHEMA_V10 = {
  ...SCHEMA_V9,
  aiItems: 'id, section, importedAt',
} as const;

/** Schema versione 11 (rete, passo 2): tabella delle relazioni salvate tra lemmi. Tabella nuova, nessuna migrazione. */
export const SCHEMA_V11 = {
  ...SCHEMA_V10,
  lemmaRelations: 'id, fromId, toId, kind',
} as const;

/** Fase 8: parole esterne (nodi della rete non ancora in archivio). Nessun indice nuovo oltre a id e forma. */
export const SCHEMA_V12 = {
  ...SCHEMA_V11,
  externalWords: 'id, simplified',
} as const;

/** Schema versione 13: contenuti dell'AI, avanzamento (separato: reimportare non tocca le risposte) e giorni. Tabelle nuove. */
export const SCHEMA_V13 = {
  ...SCHEMA_V12,
  activities: 'id, day',
  activityProgress: 'id',
  days: 'id',
} as const;

/** Schema versione 14: obiettivi del giorno, generazioni della mascotte e registro delle monete. Tabelle nuove. */
export const SCHEMA_V14 = {
  ...SCHEMA_V13,
  dailyPlans: 'id',
  mascots: 'id',
  coinMoves: 'id, at',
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
  aiItems!: Table<AiItemRecord, string>;
  activities!: Table<TutorActivity, string>;
  activityProgress!: Table<ActivityProgress, string>;
  days!: Table<DayRecord, string>;
  dailyPlans!: Table<DailyPlan, string>;
  mascots!: Table<MascotGeneration, string>;
  coinMoves!: Table<CoinMove, string>;
  lemmaRelations!: Table<LemmaRelation, string>;
  externalWords!: Table<ExternalWord, string>;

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
    this.version(9).stores(SCHEMA_V9).upgrade(upgradeV8toV9);
    this.version(10).stores(SCHEMA_V10);
    this.version(11).stores(SCHEMA_V11);
    this.version(12).stores(SCHEMA_V12);
    this.version(13).stores(SCHEMA_V13);
    this.version(14).stores(SCHEMA_V14);
  }

  private prepared: Promise<void> | null = null;

  /**
   * Prima di ogni migrazione: copia di sicurezza automatica del database di prima, poi caricamento della
   * lista HSK 3.0 (serve alla migrazione v9). Un database nuovo o già aggiornato non fa niente di tutto ciò.
   * Il database si apre sempre da qui (anche l'apertura automatica alla prima lettura), quindi la copia
   * precede sempre la migrazione. Se la copia fallisce, il database non si apre e non cambia nulla.
   */
  override open(): PromiseExtended<Dexie> {
    this.prepared ??= (async () => {
      const backup = await backupBeforeMigration(this.name, SCHEMA_VERSION);
      if (backup && backup.fromVersion < 9) await loadHskIndex();
    })().catch((e: unknown) => {
      this.prepared = null; // alla prossima apertura si riprova
      throw e;
    });
    const prepared = this.prepared;
    return new Dexie.Promise<Dexie>((resolve, reject) => {
      prepared.then(() => super.open().then(resolve, reject), reject);
    });
  }
}
