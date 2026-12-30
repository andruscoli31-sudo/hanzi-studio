// Sincronizzazione tra dispositivi: due motori (archivio di Studio e ponte), copia di sicurezza la prima volta, un giro poco dopo ogni modifica.
import { errorMessage } from '../../core/errorMessage';
import { MotoreSincro, portaDexie, SincroFerma } from '../../ponte/sincro';
import type { Porta, Remoto } from '../../ponte/sincro';
import { ServerDaPreparare } from '../../ponte/remoto';
import type { BridgeService } from '../bridge';
import type { RemoteBackupService } from '../backup/remote';
import type { ArchiveRepository } from '../repository';
import { SETTING_LAST_SYNC } from '../settingKeys';

export type SyncPhase =
  | 'disabled' // variabili Supabase assenti
  | 'signedOut'
  | 'waiting' // entrati, primo giro non ancora fatto
  | 'running'
  | 'done'
  | 'offline'
  | 'server' // il file SQL non è ancora stato eseguito
  | 'otherUser'
  | 'deletions' // troppe righe sparite: serve una conferma
  | 'error';

export interface SyncStatus {
  phase: SyncPhase;
  lastAt: string | null;
  detail: string | null;
}

/** Tra una modifica e l'invio; e tempo minimo tra due giri. */
const DELAY_MS = 10_000;
const MIN_GAP_MS = 60_000;
const POLL_MS = 5 * 60_000;

export class SyncService {
  private status: SyncStatus = { phase: 'disabled', lastAt: null, detail: null };
  private listeners = new Set<(s: SyncStatus) => void>();
  private stops: (() => void)[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private signedIn = false;
  private lastRun = 0;
  private again = false;
  private engines: Promise<{ studio: MotoreSincro; ponte: MotoreSincro }> | null = null;

  constructor(
    private readonly repo: ArchiveRepository,
    private readonly bridge: BridgeService,
    private readonly auth: RemoteBackupService | null,
    private readonly remoto: Remoto | null,
    private readonly porta: Porta,
  ) {}

  getStatus(): SyncStatus {
    return this.status;
  }
  subscribe(listener: (s: SyncStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private set(patch: Partial<SyncStatus>): void {
    this.status = { ...this.status, ...patch };
    this.listeners.forEach((l) => l(this.status));
  }

  private motors() {
    const remoto = this.remoto as Remoto;
    this.engines ??= this.repo.getDeviceId().then((device) => ({
      studio: new MotoreSincro(this.porta, remoto, device),
      ponte: new MotoreSincro(
        portaDexie(
          'ponte',
          this.bridge.ponte.db,
          {
            arrivi: { data: 'creatoIl' },
            ricevute: { data: 'il' },
            giornate: {},
          },
          () => this.bridge.ponte.avvisa(),
        ),
        remoto,
        device,
      ),
    }));
    return this.engines;
  }

  async start(): Promise<void> {
    if (!this.auth || !this.remoto) return;
    const lastAt = (await this.repo.getSetting<string>(SETTING_LAST_SYNC)) ?? null;
    this.signedIn = !!(await this.auth.getUser());
    this.set({ phase: this.signedIn ? 'waiting' : 'signedOut', lastAt });
    this.stops.push(
      this.auth.onAuthChange((user) => {
        const before = this.signedIn;
        this.signedIn = !!user;
        if (!user) this.set({ phase: 'signedOut', detail: null });
        else if (!before) this.soon(0);
      }),
      this.repo.subscribe(() => this.soon()),
      this.bridge.subscribe(() => this.soon()),
    );
    const online = () => this.soon(500);
    const visible = () => document.visibilityState === 'visible' && this.soon(800);
    const poll = setInterval(visible, POLL_MS);
    window.addEventListener('online', online);
    document.addEventListener('visibilitychange', visible);
    this.stops.push(() => {
      clearInterval(poll);
      window.removeEventListener('online', online);
      document.removeEventListener('visibilitychange', visible);
    });
    if (this.signedIn) this.soon(1500);
  }

  stop(): void {
    this.stops.forEach((f) => f());
    this.stops = [];
    clearTimeout(this.timer);
  }

  private soon(ms = DELAY_MS): void {
    if (!this.signedIn) return;
    // Serve una decisione dell'utente: non si riprova da soli.
    if (this.status.phase === 'deletions' || this.status.phase === 'otherUser') return;
    clearTimeout(this.timer);
    const wait = Math.max(ms, this.lastRun + MIN_GAP_MS - Date.now());
    this.timer = setTimeout(() => void this.run(), wait);
  }

  /** Un giro completo. `allowDeletions` = l'utente ha confermato che le righe sparite vanno tolte ovunque. */
  async run(allowDeletions = false): Promise<void> {
    if (!this.remoto || !this.signedIn) return;
    if (navigator.onLine === false) return this.set({ phase: 'offline' });
    if (this.status.phase === 'running') {
      this.again = true;
      return;
    }
    this.set({ phase: 'running', detail: null });
    try {
      const { studio, ponte } = await this.motors();
      const round = async () => {
        // Prima di fondere due archivi per la prima volta, una copia completa su questo dispositivo.
        if ((await studio.maiFatta()) && (await this.repo.countLemmas()).total > 0) {
          const copies = await this.repo.listSafetyCopies();
          if (!copies.some((c) => c.reason === 'sync'))
            await this.repo.createSafetyCopy('sync');
        }
        const opts = { eliminaTutto: allowDeletions };
        await studio.sincronizza(opts);
        await ponte.sincronizza(opts);
      };
      // Una sola alla volta tra tutte le schede delle due app: il ponte è lo stesso.
      if (navigator.locks) await navigator.locks.request('hanzi-sincro', round);
      else await round();
      const lastAt = new Date().toISOString();
      await this.repo.setSetting(SETTING_LAST_SYNC, lastAt);
      this.set({ phase: 'done', lastAt });
    } catch (e) {
      this.set({ phase: phaseOf(e), detail: errorMessage(e) });
    }
    this.lastRun = Date.now();
    if (this.again) {
      this.again = false;
      this.soon();
    }
  }

  /**
   * Prima di svuotare il dispositivo: aspetta il giro in corso, dimentica che cosa era già sincronizzato e
   * poi esegue `then`. Senza questo, a un nuovo accesso le righe mancanti sembrerebbero eliminate apposta.
   */
  async disconnect(then: () => Promise<void>): Promise<void> {
    this.stop();
    this.signedIn = false;
    this.again = false;
    const work = async () => {
      if (this.remoto) {
        const { studio, ponte } = await this.motors();
        await studio.scollega();
        await ponte.scollega();
      }
      await then();
    };
    if (globalThis.navigator?.locks) await navigator.locks.request('hanzi-sincro', work);
    else await work();
  }

  /** L'archivio locale passa all'account con cui si è entrati ora: i dati restano e si fondono con quelli trovati lì. */
  async switchAccount(): Promise<void> {
    const { studio, ponte } = await this.motors();
    await this.repo.createSafetyCopy('sync');
    await studio.scollega();
    await ponte.scollega();
    this.set({ phase: 'waiting' });
    await this.run();
  }
}

function phaseOf(e: unknown): SyncPhase {
  if (e instanceof ServerDaPreparare) return 'server';
  if (e instanceof SincroFerma) {
    if (e.motivo === 'altro-utente') return 'otherUser';
    if (e.motivo === 'troppe-eliminazioni') return 'deletions';
    return 'signedOut';
  }
  return 'error';
}
