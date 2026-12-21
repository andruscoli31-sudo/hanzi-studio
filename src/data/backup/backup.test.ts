// Test del backup remoto con un server finto: configurazione, ritardo, coda offline, retention, ripresa al riavvio.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { backupsToPrune } from '../../core/backupRetention';
import type { RetentionRule } from '../../core/backupRetention';
import type { ArchiveSnapshot } from '../../core/model';
import { HanziDb } from '../db';
import { DexieArchiveRepository } from '../dexieRepository';
import { readSupabaseConfig } from './config';
import type { RemoteBackupInfo, RemoteBackupService, RemoteUser } from './remote';
import { BackupScheduler, SETTING_LAST_BACKUP, SETTING_PENDING } from './scheduler';

class FakeRemote implements RemoteBackupService {
  backups: (RemoteBackupInfo & { snapshot: ArchiveSnapshot })[] = [];
  user: RemoteUser | null = { email: 'me@example.com' };
  fail = false;
  failPrune = false;
  /** Se impostata, l'upload aspetta questa promessa (per simulare un invio lento). */
  gate: Promise<void> | null = null;
  private n = 0;
  async getUser() {
    return this.user;
  }
  onAuthChange(_listener: (user: RemoteUser | null) => void): () => void {
    void _listener;
    return () => {};
  }
  async signIn() {}
  async signInWithGoogle() {}
  async signOut() {
    this.user = null;
  }
  async upload(snapshot: ArchiveSnapshot, deviceId: string) {
    if (this.gate) await this.gate;
    if (this.fail) throw new Error('rete');
    const info = {
      id: String(++this.n),
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, this.n)).toISOString(),
      appVersion: snapshot.appVersion,
      lemmaCount: snapshot.data.lemmas.length,
      deviceId,
    };
    this.backups.unshift({ ...info, snapshot });
    return info;
  }
  async list() {
    return this.backups;
  }
  async fetch(id: string) {
    return this.backups.find((b) => b.id === id)!.snapshot;
  }
  async prune(deviceId: string, rule: RetentionRule) {
    if (this.failPrune) throw new Error('prune');
    const own = this.backups.filter((b) => b.deviceId === deviceId);
    const ids = backupsToPrune(own, rule);
    this.backups = this.backups.filter((b) => !ids.includes(b.id));
    return ids.length;
  }
}

const lemma = (s: string, p: string) => ({
  simplified: s,
  pinyin: p,
  meaningsIt: ['x'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  tags: [],
});

let k = 0;
let repo: DexieArchiveRepository;
let remote: FakeRemote;
let online: boolean;
let timers: (() => void)[];
const scheduler = () =>
  new BackupScheduler(repo, remote, {
    isOnline: () => online,
    setTimer: (fn) => timers.push(fn),
    clearTimer: () => {},
  });
const runTimers = async (s: BackupScheduler) => {
  timers.splice(0).forEach((t) => t());
  await s.flush();
};

beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`test-backup-${++k}`), '0.2.0');
  await repo.init();
  // Per i test, l'utente ha già fatto un backup in passato (il primo backup ha un test a parte).
  await repo.setSetting(SETTING_LAST_BACKUP, '2026-01-01T00:00:00.000Z');
  remote = new FakeRemote();
  online = true;
  timers = [];
});

describe('configurazione', () => {
  it('senza entrambe le variabili il backup è disattivato', () => {
    expect(readSupabaseConfig({})).toBeNull();
    expect(readSupabaseConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull();
    expect(
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'https://x.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'k',
      }),
    ).toEqual({ url: 'https://x.supabase.co', anonKey: 'k' });
  });

  it('senza servizio remoto lo stato è "disabled" e le modifiche non falliscono', async () => {
    const s = new BackupScheduler(repo, null);
    await s.start();
    await repo.createLemma(lemma('书', 'shu1'));
    expect(s.getStatus().state).toBe('disabled');
  });
});

describe('backup automatico', () => {
  it('raggruppa le modifiche e invia dopo il ritardo', async () => {
    const s = scheduler();
    await s.start();
    await repo.createLemma(lemma('书', 'shu1'));
    await repo.createLemma(lemma('猫', 'mao1'));
    await new Promise((r) => setTimeout(r, 0));
    expect(remote.backups).toHaveLength(0);
    expect(s.getStatus().state).toBe('pending');
    await runTimers(s);
    expect(remote.backups).toHaveLength(1);
    expect(remote.backups[0].lemmaCount).toBe(2);
    expect(s.getStatus().state).toBe('idle');
    expect(await repo.getSetting(SETTING_PENDING)).toBeNull();
    s.stop();
  });

  it('offline mette in coda e invia al ritorno della rete; la coda sopravvive al riavvio', async () => {
    online = false;
    const s1 = scheduler();
    await s1.start();
    await repo.createLemma(lemma('书', 'shu1'));
    await new Promise((r) => setTimeout(r, 0));
    await runTimers(s1);
    expect(remote.backups).toHaveLength(0);
    expect(await repo.getSetting(SETTING_PENDING)).toBeTruthy();
    s1.stop(); // l'app viene chiusa

    online = true;
    const s2 = scheduler(); // nuova apertura dell'app
    await s2.start();
    expect(remote.backups).toHaveLength(1);
    expect(s2.getStatus().state).toBe('idle');
    s2.stop();
  });

  it('in caso di errore la coda resta e lo stato è "error"', async () => {
    remote.fail = true;
    const s = scheduler();
    await s.start();
    await expect(s.backupNow()).rejects.toThrow();
    expect(s.getStatus().state).toBe('error');
    expect(await repo.getSetting(SETTING_PENDING)).toBeTruthy();
    remote.fail = false;
    await s.backupNow();
    expect(remote.backups).toHaveLength(1);
    s.stop();
  });

  it('senza login non invia e lo stato è "signedOut"', async () => {
    remote.user = null;
    const s = scheduler();
    await s.start();
    await s.backupNow();
    expect(remote.backups).toHaveLength(0);
    expect(s.getStatus().state).toBe('signedOut');
    s.stop();
  });

  it('due dispositivi con molti backup non si cancellano a vicenda', async () => {
    const other = new DexieArchiveRepository(
      new HanziDb(`test-backup-b-${++k}`),
      '0.2.0',
    );
    await other.init();
    await other.setSetting(SETTING_LAST_BACKUP, '2026-01-01T00:00:00.000Z');
    const idA = await repo.getDeviceId();
    const idB = await other.getDeviceId();
    expect(idA).not.toBe(idB);
    const a = scheduler();
    const b = new BackupScheduler(other, remote, {
      setTimer: () => 0,
      clearTimer: () => {},
    });
    await a.start();
    await b.start();
    await b.backupNow();
    for (let i = 0; i < 35; i++) await a.backupNow();
    const of = (id: string) => remote.backups.filter((x) => x.deviceId === id).length;
    expect([of(idA), of(idB)]).toEqual([30, 1]);
    for (let i = 0; i < 35; i++) await b.backupNow();
    expect([of(idA), of(idB)]).toEqual([30, 30]);
    // Il dispositivo è nei metadati della riga, non nel contenuto del backup.
    expect('deviceId' in remote.backups[0].snapshot).toBe(false);
    a.stop();
    b.stop();
  });

  it('conserva solo gli ultimi 30 backup di una stessa giornata', async () => {
    const s = scheduler();
    await s.start();
    for (let i = 0; i < 33; i++) await s.backupNow();
    expect(remote.backups).toHaveLength(30);
    expect(remote.backups[0].id).toBe('33');
    s.stop();
  });

  it('le modifiche fatte durante un invio non vanno perse', async () => {
    const s = scheduler();
    await s.start();
    await repo.createLemma(lemma('书', 'shu1'));
    let open!: () => void;
    remote.gate = new Promise((r) => (open = r));
    const sending = s.backupNow();
    await new Promise((r) => setTimeout(r, 10)); // l'istantanea è già stata presa
    await repo.createLemma(lemma('猫', 'mao1')); // modifica durante l'invio
    await new Promise((r) => setTimeout(r, 0));
    open();
    await sending;
    expect(remote.backups[0].lemmaCount).toBe(1);
    expect(s.getStatus().state).toBe('pending');
    expect(await repo.getSetting(SETTING_PENDING)).toBeTruthy();
    remote.gate = null;
    await runTimers(s);
    expect(remote.backups[0].lemmaCount).toBe(2);
    expect(s.getStatus().state).toBe('idle');
    s.stop();
  });

  it('dopo un errore riprova da solo', async () => {
    const s = scheduler();
    await s.start();
    remote.fail = true;
    await expect(s.backupNow()).rejects.toThrow();
    expect(s.getStatus().state).toBe('error');
    expect(timers.length).toBeGreaterThan(0); // nuovo tentativo programmato
    remote.fail = false;
    await runTimers(s);
    expect(remote.backups).toHaveLength(1);
    expect(s.getStatus().state).toBe('idle');
    s.stop();
  });

  it('un errore nella pulizia dei vecchi backup non fa ripetere l’invio', async () => {
    remote.failPrune = true;
    const s = scheduler();
    await s.start();
    await s.backupNow();
    expect(remote.backups).toHaveLength(1);
    expect(s.getStatus().state).toBe('idle');
    expect(await repo.getSetting(SETTING_PENDING)).toBeNull();
    s.stop();
  });

  it('al primo accesso fa subito il primo backup dell’archivio esistente', async () => {
    await repo.createLemma(lemma('书', 'shu1'));
    await repo.setSetting(SETTING_PENDING, null); // archivio creato prima di configurare il backup
    await repo.setSetting(SETTING_LAST_BACKUP, null); // nessun backup ancora
    remote.user = null;
    let notify!: (u: RemoteUser | null) => void;
    remote.onAuthChange = (l: (u: RemoteUser | null) => void) => {
      notify = l;
      return () => {};
    };
    const s = scheduler();
    await s.start();
    expect(remote.backups).toHaveLength(0);
    remote.user = { email: 'me@example.com' };
    notify(remote.user);
    await new Promise((r) => setTimeout(r, 20));
    await s.flush();
    expect(remote.backups).toHaveLength(1);
    s.stop();
  });

  it('"Esegui backup ora" senza rete lascia il backup in coda', async () => {
    online = false;
    const s = scheduler();
    await s.start();
    await s.backupNow();
    expect(remote.backups).toHaveLength(0);
    expect(s.getStatus().state).toBe('pending');
    expect(s.getStatus().offline).toBe(true);
    s.stop();
  });
});
