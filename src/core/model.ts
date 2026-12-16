// Tipi del modello dati: lemma, frase d'esempio, categoria, tag, audio, evento, istantanea dell'archivio.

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

export const HSK_LEVELS = [1, 2, 3, 4, 5, 6] as const;
export type HskLevel = (typeof HSK_LEVELS)[number];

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
  notes: string;
  /** Una sola categoria per lemma (campo diretto, non tabella di collegamento). */
  categoryId: string | null;
  createdAt: string;
  updatedAt: string;
  /** Cancellazione logica. */
  archived: boolean;
}

/** Dati modificabili dall'utente per creare o aggiornare un lemma. */
export interface LemmaInput {
  simplified: string;
  pinyin: string;
  meaningsIt: string[];
  meaningsEn: string[];
  partOfSpeech: PartOfSpeech | null;
  hskLevel: HskLevel | null;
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
  | 'backup';

export type EntityType = 'lemma' | 'example' | 'category' | 'tag' | 'media' | 'archive';

export interface ArchiveEvent {
  id: string;
  type: EventType;
  entityType: EntityType;
  entityId: string;
  payload: unknown;
  createdAt: string;
  deviceId: string;
}

export interface SettingEntry {
  key: string;
  value: unknown;
}

/** Istantanea completa dell'archivio, usata per export JSON, backup e ripristino. */
export interface ArchiveSnapshot {
  format: 'hanzi-studio-archive';
  formatVersion: 1;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  deviceId: string;
  data: {
    lemmas: Lemma[];
    examples: Example[];
    categories: Category[];
    tags: Tag[];
    lemmaTags: LemmaTag[];
    /** Audio: nei backup remoti solo i metadati; nell'export JSON locale anche i dati in base64. */
    mediaAssets: (Omit<MediaAsset, 'blob'> & { dataBase64?: string })[];
    events: ArchiveEvent[];
  };
}

/** Normalizza un nome di tag: minuscolo, spazi compattati. */
export function normalizeTagName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}
