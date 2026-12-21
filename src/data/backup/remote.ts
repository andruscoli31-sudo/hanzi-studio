// Interfaccia del servizio di backup remoto (unidirezionale: dal dispositivo verso il server).
import type { RetentionRule } from '../../core/backupRetention';
import type { ArchiveSnapshot } from '../../core/model';

export interface RemoteBackupInfo {
  id: string;
  createdAt: string;
  appVersion: string;
  lemmaCount: number;
  /** Dispositivo che ha caricato il backup; null se non si sa (backup vecchi o colonna non ancora creata). */
  deviceId: string | null;
}

export interface RemoteUser {
  email: string;
}

export interface RemoteBackupService {
  getUser(): Promise<RemoteUser | null>;
  onAuthChange(listener: (user: RemoteUser | null) => void): () => void;
  /** Invia il link magico all'indirizzo email. */
  signIn(email: string, redirectTo: string): Promise<void>;
  /** Accesso con Google: il browser va sulla pagina di Google e torna all'indirizzo indicato. */
  signInWithGoogle(redirectTo: string): Promise<void>;
  signOut(): Promise<void>;
  /** Carica il backup. `deviceId` va nei metadati della riga, non nel contenuto. */
  upload(snapshot: ArchiveSnapshot, deviceId: string): Promise<RemoteBackupInfo>;
  list(): Promise<RemoteBackupInfo[]>;
  fetch(id: string): Promise<ArchiveSnapshot>;
  /**
   * Toglie i backup superflui di questo dispositivo (regola in core/backupRetention.ts). Quelli degli
   * altri dispositivi e quelli senza dispositivo non si toccano. Restituisce quanti ne ha cancellati.
   */
  prune(deviceId: string, rule: RetentionRule): Promise<number>;
}
