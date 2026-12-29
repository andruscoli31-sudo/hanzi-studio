// Formato dei backup dell'archivio (versioni 1 e 2): checksum, conteggi, validazione, anteprima e righe orfane. Funzioni pure.
import type { ArchiveSnapshot, ArchiveTable } from './model';
import { ARCHIVE_TABLES } from './model';
import { sha256Hex } from './sha256';

export const ARCHIVE_FORMAT = 'hanzi-studio-archive';
/** Versione del formato scritta dall'app. La 1 (senza conteggi, checksum, aiItems, impostazioni) resta leggibile. */
export const ARCHIVE_FORMAT_VERSION = 2;

/** Tabelle presenti in ogni backup, anche i più vecchi. */
const REQUIRED: readonly ArchiveTable[] = [
  'lemmas',
  'examples',
  'categories',
  'tags',
  'lemmaTags',
  'mediaAssets',
  'events',
];

export type BackupErrorCode =
  | 'notJson'
  | 'notArchive'
  | 'formatTooNew'
  | 'schemaTooNew'
  | 'badHeader'
  | 'badTable'
  | 'badRow'
  | 'duplicate'
  | 'counts'
  | 'checksumMissing'
  | 'checksum';

/** Backup rifiutato: `code` e `params` servono al messaggio tradotto (`restore.error.<code>`). */
export class BackupFormatError extends Error {
  constructor(
    readonly code: BackupErrorCode,
    readonly params: Record<string, string | number> = {},
  ) {
    super(`Backup non valido: ${code} ${JSON.stringify(params)}`);
    this.name = 'BackupFormatError';
  }
}

/**
 * JSON con le chiavi in ordine: lo stesso contenuto dà sempre lo stesso testo, anche se il file è stato
 * reindentato o se il database del server (jsonb) ha cambiato l'ordine delle chiavi.
 */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    // Come JSON.stringify: una data diventa testo.
    if (value instanceof Date) return JSON.stringify(value) ?? 'null';
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** Checksum di tutto il backup tranne il checksum stesso (intestazione compresa). */
export function archiveChecksum(snapshot: ArchiveSnapshot): Promise<string> {
  return sha256Hex(canonicalJson({ ...snapshot, checksum: undefined }));
}

export function countRows(
  data: ArchiveSnapshot['data'],
): Partial<Record<ArchiveTable, number>> {
  const counts: Partial<Record<ArchiveTable, number>> = {};
  for (const table of ARCHIVE_TABLES) {
    const rows = data[table];
    if (rows) counts[table] = rows.length;
  }
  return counts;
}

/** Aggiunge conteggi e checksum a un'istantanea appena letta dal database. */
export async function sealSnapshot(
  snapshot: Omit<ArchiveSnapshot, 'counts' | 'checksum'>,
): Promise<ArchiveSnapshot> {
  const counted: ArchiveSnapshot = { ...snapshot, counts: countRows(snapshot.data) };
  return { ...counted, checksum: await archiveChecksum(counted) };
}

/** Chiave primaria di una riga, oppure null se la riga non ha i campi necessari. */
export function rowKey(table: ArchiveTable, row: unknown): string | null {
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const text = (v: unknown): v is string => typeof v === 'string' && v !== '';
  if (table === 'lemmaTags')
    return text(r.lemmaId) && text(r.tagId) ? `${r.lemmaId}|${r.tagId}` : null;
  if (table === 'settings') return text(r.key) ? r.key : null;
  if (!text(r.id)) return null;
  if (table === 'lemmas' && typeof r.simplified !== 'string') return null;
  if (table === 'examples' && !Array.isArray(r.lemmaIds)) return null;
  if ((table === 'srsStates' || table === 'reviews') && !text(r.lemmaId)) return null;
  return r.id;
}

/** Vincoli di unicità del database oltre alla chiave primaria. */
const UNIQUE: Partial<Record<ArchiveTable, (row: never) => string>> = {
  tags: (r: { name: string }) => r.name,
  srsStates: (r: { lemmaId: string; competency: string }) =>
    `${r.lemmaId}|${r.competency}`,
  grammarStates: (r: { structureId: string }) => r.structureId,
};

const isVersion = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1;

/**
 * Controlla un backup prima di usarlo, senza toccare l'archivio. Solleva `BackupFormatError` alla prima
 * cosa che non va. `schemaVersion` è quella del database attuale: un backup più nuovo si rifiuta.
 */
export async function validateSnapshot(
  value: unknown,
  schemaVersion: number,
): Promise<ArchiveSnapshot> {
  const s = value as ArchiveSnapshot;
  if (!s || typeof s !== 'object' || s.format !== ARCHIVE_FORMAT)
    throw new BackupFormatError('notArchive');
  if (!isVersion(s.formatVersion))
    throw new BackupFormatError('badHeader', { field: 'formatVersion' });
  if (s.formatVersion > ARCHIVE_FORMAT_VERSION)
    throw new BackupFormatError('formatTooNew', {
      found: s.formatVersion,
      supported: ARCHIVE_FORMAT_VERSION,
    });
  if (!isVersion(s.schemaVersion))
    throw new BackupFormatError('badHeader', { field: 'schemaVersion' });
  if (s.schemaVersion > schemaVersion)
    throw new BackupFormatError('schemaTooNew', {
      found: s.schemaVersion,
      supported: schemaVersion,
    });
  if (typeof s.appVersion !== 'string')
    throw new BackupFormatError('badHeader', { field: 'appVersion' });
  if (typeof s.exportedAt !== 'string' || Number.isNaN(Date.parse(s.exportedAt)))
    throw new BackupFormatError('badHeader', { field: 'exportedAt' });
  if (!s.data || typeof s.data !== 'object')
    throw new BackupFormatError('badHeader', { field: 'data' });

  for (const table of ARCHIVE_TABLES) {
    const rows: unknown = s.data[table];
    if (rows === undefined && !REQUIRED.includes(table)) continue;
    if (!Array.isArray(rows)) throw new BackupFormatError('badTable', { table });
    const seen = new Set<string>();
    const unique = new Set<string>();
    rows.forEach((row, i) => {
      const key = rowKey(table, row);
      if (key === null) throw new BackupFormatError('badRow', { table, row: i + 1 });
      if (seen.has(key)) throw new BackupFormatError('duplicate', { table, id: key });
      seen.add(key);
      const other = UNIQUE[table]?.(row as never);
      if (other === undefined) return;
      if (unique.has(other))
        throw new BackupFormatError('duplicate', { table, id: other });
      unique.add(other);
    });
  }

  if (s.formatVersion >= 2) {
    const actual = countRows(s.data);
    for (const table of ARCHIVE_TABLES) {
      if (actual[table] !== s.counts?.[table])
        throw new BackupFormatError('counts', {
          table,
          expected: s.counts?.[table] ?? '—',
          found: actual[table] ?? '—',
        });
    }
    if (!s.checksum) throw new BackupFormatError('checksumMissing');
    if (s.checksum !== (await archiveChecksum(s)))
      throw new BackupFormatError('checksum');
  }
  return s;
}

/** Legge il testo di un file e lo convalida. */
export async function parseArchiveText(
  text: string,
  schemaVersion: number,
): Promise<ArchiveSnapshot> {
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new BackupFormatError('notJson');
  }
  return validateSnapshot(value, schemaVersion);
}

/** Una riga che cita qualcosa che nel backup non c'è. */
export interface OrphanRow {
  table: ArchiveTable;
  /** Chiave della riga. */
  row: string;
  /** Campo con il riferimento. */
  field: string;
  /** Id che manca. */
  missing: string;
}

/**
 * Righe orfane del backup: si segnalano e si ripristinano così come sono, mai scartate. Per i backup
 * vecchi che non hanno una tabella (per esempio le sessioni) quel riferimento non si può controllare.
 */
export function findOrphans(data: ArchiveSnapshot['data']): OrphanRow[] {
  const ids = (rows: readonly { id: string }[] | undefined) =>
    rows ? new Set(rows.map((r) => r.id)) : null;
  const lemmas = ids(data.lemmas);
  const tags = ids(data.tags);
  const categories = ids(data.categories);
  const examples = ids(data.examples);
  const sessions = ids(data.sessions);
  const externals = ids(data.externalWords);
  const out: OrphanRow[] = [];
  const check = (
    table: ArchiveTable,
    row: string,
    field: string,
    id: string | null | undefined,
    known: Set<string> | null,
  ) => {
    if (id && known && !known.has(id)) out.push({ table, row, field, missing: id });
  };
  for (const l of data.lemmas)
    check('lemmas', l.id, 'categoryId', l.categoryId, categories);
  for (const e of data.examples)
    for (const id of e.lemmaIds) check('examples', e.id, 'lemmaIds', id, lemmas);
  for (const c of data.categories)
    check('categories', c.id, 'parentId', c.parentId, categories);
  for (const l of data.lemmaTags) {
    const row = `${l.lemmaId}|${l.tagId}`;
    check('lemmaTags', row, 'lemmaId', l.lemmaId, lemmas);
    check('lemmaTags', row, 'tagId', l.tagId, tags);
  }
  for (const m of data.mediaAssets) {
    check('mediaAssets', m.id, 'lemmaId', m.lemmaId, lemmas);
    check('mediaAssets', m.id, 'exampleId', m.exampleId, examples);
  }
  for (const s of data.srsStates ?? [])
    check('srsStates', s.id, 'lemmaId', s.lemmaId, lemmas);
  for (const r of data.reviews ?? []) {
    check('reviews', r.id, 'lemmaId', r.lemmaId, lemmas);
    check('reviews', r.id, 'sessionId', r.sessionId, sessions);
  }
  const activities = ids(data.activities);
  for (const p of data.activityProgress ?? [])
    check('activityProgress', p.id, 'id', p.id, activities);
  for (const r of data.lemmaRelations ?? [])
    for (const field of ['fromId', 'toId'] as const) {
      const id = r[field];
      const ext = typeof id === 'string' && id.startsWith('ext:');
      check(
        'lemmaRelations',
        r.id,
        field,
        ext ? id.slice(4) : id,
        ext ? externals : lemmas,
      );
    }
  return out;
}

/** Confronto di una tabella tra il backup e l'archivio attuale. */
export interface TableDiff {
  table: ArchiveTable;
  /** false se il backup non contiene la tabella: quella locale resta com'è. */
  inBackup: boolean;
  /** Righe del backup che qui non ci sono. */
  added: number;
  /** Righe presenti in entrambi (vale il contenuto del backup, tranne per gli eventi). */
  present: number;
  /** Righe di questo dispositivo che nel backup mancano. */
  missing: number;
  /** Quante delle mancanti verranno tolte: nessun evento, e solo gli audio di parole che spariscono. */
  removed: number;
}

export interface RestorePreview {
  formatVersion: number;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  tables: TableDiff[];
  orphans: OrphanRow[];
  /** Audio citati dal backup senza il file, e che non sono nemmeno su questo dispositivo. */
  audioWithoutFile: number;
}

export function diffTable(
  table: ArchiveTable,
  rows: readonly unknown[] | undefined,
  localKeys: ReadonlySet<string>,
): TableDiff {
  if (!rows)
    return { table, inBackup: false, added: 0, present: 0, missing: 0, removed: 0 };
  let present = 0;
  for (const row of rows) if (localKeys.has(rowKey(table, row) ?? '')) present++;
  const missing = localKeys.size - present;
  return {
    table,
    inBackup: true,
    added: rows.length - present,
    present,
    missing,
    removed: table === 'events' ? 0 : missing,
  };
}
