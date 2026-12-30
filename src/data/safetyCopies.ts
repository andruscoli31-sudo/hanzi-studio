// Copie di sicurezza ripristinabili dell'archivio, in un database IndexedDB separato. Si cancellano solo su richiesta dell'utente.
import Dexie from 'dexie';
import type { Table } from 'dexie';

/** Perché è stata fatta la copia. `previous` = quella salvata nelle impostazioni dalle versioni precedenti dell'app. */
export type SafetyCopyReason = 'restore' | 'hanziSrs' | 'sync' | 'previous';

export interface SafetyCopyInfo {
  id: string;
  createdAt: string;
  reason: SafetyCopyReason;
  lemmaCount: number;
  /** Dimensione del contenuto in byte. */
  bytes: number;
}

/** Il contenuto sta in una tabella a parte: l'elenco si legge senza caricare le copie intere. */
class SafetyDb extends Dexie {
  info!: Table<SafetyCopyInfo, string>;
  content!: Table<{ id: string; text: string }, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ info: 'id, createdAt', content: 'id' });
  }
}

export class SafetyCopyStore {
  readonly name: string;

  constructor(archiveDbName: string) {
    this.name = `${archiveDbName}-copie`;
  }

  /** Apre il database solo per la durata dell'operazione. */
  private async use<T>(work: (db: SafetyDb) => Promise<T>): Promise<T> {
    const db = new SafetyDb(this.name);
    try {
      return await work(db);
    } finally {
      db.close();
    }
  }

  /** Salva la copia. Se lo spazio non basta solleva l'errore e non resta niente a metà. */
  add(info: SafetyCopyInfo, text: string): Promise<void> {
    return this.use((db) =>
      db.transaction('rw', db.info, db.content, async () => {
        await db.info.add(info);
        await db.content.add({ id: info.id, text });
      }),
    );
  }

  async list(): Promise<SafetyCopyInfo[]> {
    if (!(await Dexie.exists(this.name))) return [];
    return this.use((db) => db.info.orderBy('createdAt').reverse().toArray());
  }

  async read(id: string): Promise<string | null> {
    if (!(await Dexie.exists(this.name))) return null;
    return this.use(async (db) => (await db.content.get(id))?.text ?? null);
  }

  /** Elimina tutte le copie, database compreso. */
  async destroy(): Promise<void> {
    await Dexie.delete(this.name);
  }

  remove(id: string): Promise<void> {
    return this.use((db) =>
      db.transaction('rw', db.info, db.content, async () => {
        await db.info.delete(id);
        await db.content.delete(id);
      }),
    );
  }
}
