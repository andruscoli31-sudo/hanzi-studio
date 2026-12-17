// Copia di sicurezza automatica prima di una migrazione dello schema: l'archivio vecchio si salva in un altro database IndexedDB.
import Dexie from 'dexie';

/** Database separato che non ha migrazioni: contiene solo le copie di sicurezza. */
export const BACKUP_DB_NAME = 'hanzi-studio-backup';
/** Quante copie tenere: le più recenti. */
export const KEEP_BACKUPS = 3;

export interface PreMigrationBackup {
  id: string;
  createdAt: string;
  fromVersion: number;
  toVersion: number;
  /** Tutte le tabelle del database di prima, riga per riga (degli audio solo i metadati, senza i dati). */
  tables: Record<string, unknown[]>;
}

export interface PreMigrationBackupInfo {
  id: string;
  createdAt: string;
  fromVersion: number;
  toVersion: number;
  counts: Record<string, number>;
}

function backupDb(): Dexie {
  const db = new Dexie(BACKUP_DB_NAME);
  db.version(1).stores({ snapshots: 'id, createdAt' });
  return db;
}

/** Versione dello schema del database esistente, o null se non esiste ancora (primo avvio). */
export async function existingSchemaVersion(dbName: string): Promise<number | null> {
  if (!(await Dexie.exists(dbName))) return null;
  const probe = new Dexie(dbName);
  try {
    await probe.open(); // senza schema dichiarato: legge quello che c'è, senza migrare
    return probe.verno;
  } finally {
    probe.close();
  }
}

/**
 * Se il database esiste con uno schema più vecchio di `targetVersion`, ne salva una copia completa nel
 * database delle copie di sicurezza e restituisce la copia. Se il database non esiste (primo avvio) o è
 * già aggiornato, non fa niente e restituisce null. Se la copia fallisce solleva l'errore: la migrazione
 * non parte e i dati restano com'erano.
 *
 * Scelta: copia in IndexedDB invece di un file in download, perché parte da sola all'apertura dell'app
 * (un download automatico verrebbe bloccato o confonderebbe l'utente) e non esce dal dispositivo. I dati
 * degli audio non si copiano (le migrazioni non li toccano e raddoppierebbero lo spazio): restano nel
 * database originale. Per avere un file, da Impostazioni si può scaricare la copia.
 */
export async function backupBeforeMigration(
  dbName: string,
  targetVersion: number,
  now: () => Date = () => new Date(),
): Promise<PreMigrationBackup | null> {
  if (!(await Dexie.exists(dbName))) return null;
  const source = new Dexie(dbName);
  try {
    await source.open();
    const from = source.verno;
    if (from >= targetVersion) return null;
    const tables: Record<string, unknown[]> = {};
    for (const table of source.tables) {
      const rows = await table.toArray();
      tables[table.name] =
        table.name === 'mediaAssets'
          ? rows.map((r: Record<string, unknown>) => {
              const meta = { ...r };
              delete meta.blob;
              return meta;
            })
          : rows;
    }
    const createdAt = now().toISOString();
    const backup: PreMigrationBackup = {
      id: `v${from}-to-v${targetVersion}-${createdAt}`,
      createdAt,
      fromVersion: from,
      toVersion: targetVersion,
      tables,
    };
    const store = backupDb();
    try {
      await store.table('snapshots').put(backup);
      const all = (await store
        .table('snapshots')
        .orderBy('createdAt')
        .primaryKeys()) as string[];
      // Le copie più vecchie si tolgono solo dopo aver salvato quella nuova.
      const old = all.slice(0, Math.max(0, all.length - KEEP_BACKUPS));
      if (old.length) await store.table('snapshots').bulkDelete(old);
    } finally {
      store.close();
    }
    return backup;
  } finally {
    source.close();
  }
}

/** Elenco delle copie di sicurezza, dalla più recente, con il numero di righe di ogni tabella. */
export async function listPreMigrationBackups(): Promise<PreMigrationBackupInfo[]> {
  if (!(await Dexie.exists(BACKUP_DB_NAME))) return [];
  const store = backupDb();
  try {
    const all = (await store.table('snapshots').toArray()) as PreMigrationBackup[];
    return all
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((b) => ({
        id: b.id,
        createdAt: b.createdAt,
        fromVersion: b.fromVersion,
        toVersion: b.toVersion,
        counts: Object.fromEntries(
          Object.entries(b.tables).map(([name, rows]) => [name, rows.length]),
        ),
      }));
  } finally {
    store.close();
  }
}

/** Legge una copia di sicurezza intera (per scaricarla come file). */
export async function readPreMigrationBackup(
  id: string,
): Promise<PreMigrationBackup | null> {
  if (!(await Dexie.exists(BACKUP_DB_NAME))) return null;
  const store = backupDb();
  try {
    return ((await store.table('snapshots').get(id)) as PreMigrationBackup) ?? null;
  } finally {
    store.close();
  }
}
