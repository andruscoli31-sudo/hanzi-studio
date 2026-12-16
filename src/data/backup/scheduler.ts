// Pianificazione del backup remoto: ritardo di 30 s dopo le modifiche, coda persistente offline, retention.
import type { ArchiveRepository } from '../repository';
import type { RemoteBackupInfo, RemoteBackupService } from './remote';

export const BACKUP_DELAY_MS = 30_000;
export const BACKUP_KEEP = 30;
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
  keep?: number;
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
  private readonly opts: Required<SchedulerOptions>;
  private stops: (() => void)[] = [];

  constructor(
    private readonly repo: ArchiveRepository,
    readonly remote: RemoteBackupService | null,
    options: SchedulerOptions = {},
  ) {
    this.opts = {
      delayMs: BACKUP_DELAY_MS,
      keep: BACKUP_KEEP,
      isOnline: () => (typeof navigator === 'undefined' ? true : navigator.onLine),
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
        this.signedIn = !!user;
        this.set({ state: this.baseState(this.status.pendingSince) });
        if (user && this.status.pendingSince) void this.flush();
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
    if (pendingSince) await this.flush();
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
    let pendingSince = this.status.pendingSince;
    if (!pendingSince) {
      pendingSince = this.opts.now().toISOString();
      await this.repo.setSetting(SETTING_PENDING, pendingSince);
    }
    this.set({ pendingSince, state: this.signedIn ? 'pending' : 'signedOut' });
    if (this.timer) this.opts.clearTimer(this.timer);
    this.timer = this.opts.setTimer(() => {
      this.timer = null;
      void this.flush();
    }, this.opts.delayMs);
  }

  /** "Esegui backup ora": invia subito, anche senza modifiche in coda. */
  async backupNow(): Promise<void> {
    if (!this.remote) return;
    if (!this.status.pendingSince) {
      const now = this.opts.now().toISOString();
      await this.repo.setSetting(SETTING_PENDING, now);
      this.set({ pendingSince: now });
    }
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
    const startedPending = this.status.pendingSince;
    this.set({ state: 'running', error: null });
    try {
      const snapshot = await this.repo.snapshot({ includeMedia: false });
      const info: RemoteBackupInfo = await remote.upload(snapshot);
      await remote.prune(this.opts.keep);
      await this.repo.setSetting(SETTING_LAST_BACKUP, info.createdAt);
      // Se sono arrivate altre modifiche durante l'invio, la coda resta.
      const stillPending = this.status.pendingSince !== startedPending;
      if (!stillPending) await this.repo.setSetting(SETTING_PENDING, null);
      this.set({
        state: stillPending ? 'pending' : 'idle',
        pendingSince: stillPending ? this.status.pendingSince : null,
        lastBackupAt: info.createdAt,
      });
    } catch (e) {
      this.set({ state: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  }
}
