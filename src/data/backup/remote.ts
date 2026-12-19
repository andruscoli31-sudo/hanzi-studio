// Interfaccia del servizio di backup remoto (unidirezionale: dal dispositivo verso il server).
import type { ArchiveSnapshot } from '../../core/model';

export interface RemoteBackupInfo {
  id: string;
  createdAt: string;
  appVersion: string;
  lemmaCount: number;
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
  upload(snapshot: ArchiveSnapshot): Promise<RemoteBackupInfo>;
  list(): Promise<RemoteBackupInfo[]>;
  fetch(id: string): Promise<ArchiveSnapshot>;
  /** Tiene solo gli ultimi `keep` backup. Restituisce quanti ne ha cancellati. */
  prune(keep: number): Promise<number>;
}
