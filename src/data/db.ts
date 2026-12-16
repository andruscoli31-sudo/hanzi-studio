// Database locale IndexedDB gestito con Dexie: tabelle, indici e versione dello schema.
import Dexie from 'dexie';
import type { Table } from 'dexie';
import type {
  ArchiveEvent,
  Category,
  Example,
  Lemma,
  LemmaTag,
  MediaAsset,
  SettingEntry,
  Tag,
} from '../core/model';

export const DB_NAME = 'hanzi-studio';

/** Versione attuale dello schema. Ogni modifica futura aggiunge una versione in migrations.ts. */
export const SCHEMA_VERSION = 1;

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

export class HanziDb extends Dexie {
  lemmas!: Table<Lemma, string>;
  examples!: Table<Example, string>;
  categories!: Table<Category, string>;
  tags!: Table<Tag, string>;
  lemmaTags!: Table<LemmaTag, [string, string]>;
  mediaAssets!: Table<MediaAsset, string>;
  events!: Table<ArchiveEvent, string>;
  settings!: Table<SettingEntry, string>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores(SCHEMA_V1);
  }
}
