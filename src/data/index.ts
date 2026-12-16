// Punto di ingresso del livello dati: crea il repository locale e il servizio di backup (se configurato).
import { getAppInfo } from '../app/appInfo';
import { readSupabaseConfig } from './backup/config';
import { BackupScheduler } from './backup/scheduler';
import { SupabaseBackupService } from './backup/supabaseRemote';
import { DexieArchiveRepository } from './dexieRepository';
import { HanziDb } from './db';
import type { ArchiveRepository } from './repository';

export { eseguiDiagnosticaStorage } from './diagnostica';
export type * from './repository';

export interface DataServices {
  repo: ArchiveRepository;
  backup: BackupScheduler;
}

/** Crea i servizi dati dell'app. Senza variabili Supabase il backup remoto resta disattivato. */
export function createDataServices(): DataServices {
  const repo = new DexieArchiveRepository(new HanziDb(), getAppInfo().version);
  const config = readSupabaseConfig();
  const remote = config ? new SupabaseBackupService(config) : null;
  return { repo, backup: new BackupScheduler(repo, remote) };
}
