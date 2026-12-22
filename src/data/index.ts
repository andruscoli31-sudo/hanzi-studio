// Punto di ingresso del livello dati: crea il repository locale e il servizio di backup (se configurato).
import { getAppInfo } from '../app/appInfo';
import { readSupabaseConfig } from './backup/config';
import { BackupScheduler } from './backup/scheduler';
import { SupabaseBackupService } from './backup/supabaseRemote';
import { DexieArchiveRepository } from './dexieRepository';
import { HanziDb } from './db';
import type { ArchiveRepository } from './repository';
import { BridgeService } from './bridge';
import { portaStudio } from './sync/portaStudio';
import { SyncService } from './sync/service';
import { catalogSource } from './catalogo';
import type { CatalogSource } from './catalogo';
import { remotoSupabase } from '../ponte/remoto';

export { eseguiDiagnosticaStorage } from './diagnostica';
export type * from './repository';

export interface DataServices {
  repo: ArchiveRepository;
  backup: BackupScheduler;
  /** Ponte con Interactive Hanzi (stessa origine, funziona senza rete). */
  bridge: BridgeService;
  /** Sincronizzazione tra i dispositivi dello stesso account. */
  sync: SyncService;
  /** Catalogo di partenza: sola lettura, fuori dall'archivio. */
  catalog: CatalogSource;
}

/** Crea i servizi dati dell'app. Senza variabili Supabase il backup remoto resta disattivato. */
export function createDataServices(): DataServices {
  const db = new HanziDb();
  const repo = new DexieArchiveRepository(db, getAppInfo().version);
  const config = readSupabaseConfig();
  const remote = config ? new SupabaseBackupService(config) : null;
  const bridge = new BridgeService(repo);
  const porta = portaStudio(db, {
    onChange: () => repo.refresh(),
    deviceId: () => repo.getDeviceId(),
  });
  const sync = new SyncService(
    repo,
    bridge,
    remote,
    remote && remotoSupabase(() => remote.client()),
    porta,
  );
  return {
    repo,
    backup: new BackupScheduler(repo, remote),
    bridge,
    sync,
    catalog: catalogSource,
  };
}
