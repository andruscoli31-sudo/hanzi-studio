// Test del backup remoto con un server finto: configurazione, ritardo, coda offline, retention, ripresa al riavvio.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import type { ArchiveSnapshot } from '../../core/model';
import { HanziDb } from '../db';
import { DexieArchiveRepository } from '../dexieRepository';
import { readSupabaseConfig } from './config';
import type { RemoteBackupInfo, RemoteBackupService, RemoteUser } from './remote';
import { BackupScheduler, SETTING_PENDING } from './scheduler';

class FakeRemote implements RemoteBackupService {
  backups: (RemoteBackupInfo & { snapshot: ArchiveSnapshot })[] = [];
  user: RemoteUser | null = { email: 'me@example.com' };
  fail = false;
  private n = 0;
  async getUser() {
    return this.user;
  }
  onAuthChange() {
    return () => {};
  }
  async signIn() {}
  async signOut() {
    this.user = null;
  }
  async upload(snapshot: ArchiveSnapshot) {
    if (this.fail) throw new Error('rete');
    const info = {
      id: String(++this.n),
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, this.n)).toISOString(),
      appVersion: snapshot.appVersion,
      lemmaCount: snapshot.data.lemmas.length,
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
  async prune(keep: number) {
    const removed = this.backups.length - keep;
    this.backups = this.backups.slice(0, keep);
    return Math.max(0, removed);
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

  it('conserva solo gli ultimi 30 backup', async () => {
    const s = scheduler();
    await s.start();
    for (let i = 0; i < 33; i++) await s.backupNow();
    expect(remote.backups).toHaveLength(30);
    expect(remote.backups[0].id).toBe('33');
    s.stop();
  });
});
