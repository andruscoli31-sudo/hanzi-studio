// Pianificazione del backup remoto: ritardo di 30 s dopo le modifiche, coda persistente offline, retention.
import { errorMessage } from '../../core/errorMessage';
import type { ArchiveRepository } from '../repository';
import type { RemoteBackupInfo, RemoteBackupService } from './remote';

export const BACKUP_DELAY_MS = 30_000;
/** Backup conservati per ogni dispositivo: gli ultimi 30… */
export const BACKUP_KEEP = 30;
/** …più l'ultimo di ognuno dei 30 giorni più recenti in cui il dispositivo ha fatto un backup. */
export const BACKUP_KEEP_DAYS = 30;
/** Primo nuovo tentativo dopo un errore; poi raddoppia fino a 15 minuti. */
export const RETRY_MS = 60_000;
export const RETRY_MAX_MS = 15 * 60_000;
export const SETTING_PENDING = 'backup.pendingSince';
export const SETTING_LAST_BACKUP = 'backup.lastAt';

export type BackupState =
  | 'disabled' // variabili Supabase assenti
  | 'signedOut' // configurato ma senza login
  | 'idle'
  | 'pending' // modifiche in attesa (ritardo, rete assente o in coda)
  | 'running'
  | 'error';

export interface BackupStatus {
  state: BackupState;
  pendingSince: string | null;
  lastBackupAt: string | null;
  error: string | null;
  offline: boolean;
}

export interface SchedulerOptions {
  delayMs?: number;
  retryMs?: number;
  keep?: number;
  keepDays?: number;
  isOnline?: () => boolean;
  now?: () => Date;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export class BackupScheduler {
  private status: BackupStatus = {
    state: 'disabled',
    pendingSince: null,
    lastBackupAt: null,
    error: null,
    offline: false,
  };
  private listeners = new Set<(s: BackupStatus) => void>();
  private timer: unknown = null;
  private running: Promise<void> | null = null;
  private signedIn = false;
  /** Contatore delle modifiche: serve a capire se l'archivio è cambiato durante un invio. */
  private changes = 0;
  private failures = 0;
  private readonly opts: Required<SchedulerOptions>;
  private stops: (() => void)[] = [];

  constructor(
    private readonly repo: ArchiveRepository,
    readonly remote: RemoteBackupService | null,
    options: SchedulerOptions = {},
  ) {
    this.opts = {
      delayMs: BACKUP_DELAY_MS,
      retryMs: RETRY_MS,
      keep: BACKUP_KEEP,
      keepDays: BACKUP_KEEP_DAYS,
      // Solo "onLine === false" vale come offline: dove la proprietà manca (per esempio Node) si presume la rete.
      isOnline: () =>
        typeof navigator === 'undefined' ? true : navigator.onLine !== false,
      now: () => new Date(),
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      ...options,
    };
  }

  get enabled(): boolean {
    return this.remote !== null;
  }

  getStatus(): BackupStatus {
    return this.status;
  }

  subscribe(listener: (s: BackupStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private set(patch: Partial<BackupStatus>): void {
    this.status = { ...this.status, ...patch, offline: !this.opts.isOnline() };
    this.listeners.forEach((l) => l(this.status));
  }

  /** Avvia l'ascolto delle modifiche e della rete; invia subito la coda rimasta da una sessione precedente. */
  async start(): Promise<void> {
    const pendingSince = (await this.repo.getSetting<string>(SETTING_PENDING)) ?? null;
    const lastBackupAt =
      (await this.repo.getSetting<string>(SETTING_LAST_BACKUP)) ?? null;
    if (!this.remote) {
      this.set({ state: 'disabled', pendingSince, lastBackupAt });
      return;
    }
    this.signedIn = !!(await this.remote.getUser());
    this.set({ state: this.baseState(pendingSince), pendingSince, lastBackupAt });
    this.stops.push(this.repo.subscribe(() => void this.markDirty()));
    this.stops.push(
      this.remote.onAuthChange((user) => {
        const wasSignedIn = this.signedIn;
        this.signedIn = !!user;
        this.set({ state: this.baseState(this.status.pendingSince) });
        if (user && !wasSignedIn) void this.afterSignIn();
      }),
    );
    if (typeof window !== 'undefined') {
      const onOnline = () => void this.flush();
      const onOffline = () => this.set({});
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
      this.stops.push(() => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      });
    }
    if (this.signedIn) await this.afterSignIn();
  }

  /** Dopo l'accesso: invia la coda; se non c'è mai stato un backup, salva subito l'archivio esistente. */
  private async afterSignIn(): Promise<void> {
    if (!this.status.pendingSince && !this.status.lastBackupAt) await this.enqueue();
    if (this.status.pendingSince) await this.flush();
  }

  /** Registra una modifica e salva subito la coda in IndexedDB, così sopravvive alla chiusura dell'app. */
  private async enqueue(): Promise<void> {
    this.changes++;
    if (this.status.pendingSince) return;
    const now = this.opts.now().toISOString();
    await this.repo.setSetting(SETTING_PENDING, now);
    this.set({ pendingSince: now });
  }

  private schedule(ms: number): void {
    if (this.timer) this.opts.clearTimer(this.timer);
    this.timer = this.opts.setTimer(() => {
      this.timer = null;
      void this.flush();
    }, ms);
  }

  stop(): void {
    this.stops.forEach((s) => s());
    this.stops = [];
    if (this.timer) this.opts.clearTimer(this.timer);
  }

  private baseState(pendingSince: string | null): BackupState {
    if (!this.remote) return 'disabled';
    if (!this.signedIn) return 'signedOut';
    return pendingSince ? 'pending' : 'idle';
  }

  /** Segna che l'archivio è cambiato: la coda è salvata subito, l'invio parte dopo il ritardo. */
  async markDirty(): Promise<void> {
    if (!this.remote) return;
    await this.enqueue();
    if (this.status.state !== 'running') {
      this.set({ state: this.signedIn ? 'pending' : 'signedOut' });
    }
    this.schedule(this.opts.delayMs);
  }

  /** "Esegui backup ora": invia subito, anche senza modifiche in coda. */
  async backupNow(): Promise<void> {
    if (!this.remote) return;
    await this.enqueue();
    await this.running; // se un invio è già in corso, si aspetta e si rinvia con i dati aggiornati
    await this.flush();
    if (this.status.state === 'error') throw new Error(this.status.error ?? 'backup');
  }

  /** Invia la coda se possibile; se la rete o il login mancano, la lascia in coda. */
  async flush(): Promise<void> {
    if (this.running) return this.running;
    this.running = this.doFlush().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async doFlush(): Promise<void> {
    const remote = this.remote;
    if (!remote || !this.status.pendingSince) return;
    if (!this.opts.isOnline() || !this.signedIn) {
      this.set({ state: this.baseState(this.status.pendingSince) });
      return;
    }
    const changesAtStart = this.changes;
    this.set({ state: 'running', error: null });
    let info: RemoteBackupInfo;
    let deviceId: string;
    try {
      const snapshot = await this.repo.snapshot({ includeMedia: false });
      deviceId = await this.repo.getDeviceId();
      info = await remote.upload(snapshot, deviceId);
    } catch (e) {
      // La coda resta salvata; nuovo tentativo con attesa crescente (1, 2, 4… fino a 15 minuti).
      const wait = Math.min(this.opts.retryMs * 2 ** this.failures, RETRY_MAX_MS);
      this.failures++;
      this.set({ state: 'error', error: errorMessage(e) });
      this.schedule(wait);
      return;
    }
    this.failures = 0;
    try {
      const { keep, keepDays } = this.opts;
      await remote.prune(deviceId, { keep, keepDays });
    } catch {
      // La pulizia dei vecchi backup riproverà al prossimo invio: il backup appena fatto è valido.
    }
    await this.repo.setSetting(SETTING_LAST_BACKUP, info.createdAt);
    // Se l'archivio è cambiato durante l'invio, quelle modifiche non sono nel backup: restano in coda.
    if (this.changes !== changesAtStart) {
      this.set({ state: 'pending', lastBackupAt: info.createdAt });
      this.schedule(this.opts.delayMs);
      return;
    }
    await this.repo.setSetting(SETTING_PENDING, null);
    this.set({ state: 'idle', pendingSince: null, lastBackupAt: info.createdAt });
  }
}
