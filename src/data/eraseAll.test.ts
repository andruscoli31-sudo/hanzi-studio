// «Elimina tutto»: sparisce tutto da questo dispositivo, niente dal server; senza uscita dall'account non si tocca nulla.
// @vitest-environment node
import Dexie from 'dexie';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LemmaInput } from '../core/model';
import { Ponte } from '../ponte/deposito';
import type { Remoto, RigaRemota } from '../ponte/sincro';
import { BackupScheduler } from './backup/scheduler';
import type { RemoteBackupService } from './backup/remote';
import { BridgeService } from './bridge';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';
import { eraseEverything, StillSignedInError } from './eraseAll';
import { portaStudio } from './sync/portaStudio';
import { SyncService } from './sync/service';

const word: LemmaInput = {
  simplified: '影响',
  pinyin: 'ying3xiang3',
  meaningsIt: ['influenza'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: 3,
  notes: '',
  categoryId: null,
  tags: [],
};

/** Server in memoria: tiene l'ultima versione di ogni riga. */
function server() {
  const rows = new Map<string, RigaRemota>();
  let seq = 0;
  let user: string | null = 'io';
  const remoto: Remoto = {
    utente: async () => user,
    scarica: async (app, after, limit) =>
      structuredClone(
        [...rows.values()]
          .filter((r) => r.app === app && r.seq! > after)
          .sort((a, b) => a.seq! - b.seq!)
          .slice(0, limit),
      ),
    invia: async (list) => {
      for (const r of structuredClone(list))
        rows.set(`${r.app}|${r.tabella}|${r.id}`, { ...r, seq: ++seq });
      return list.length;
    },
  };
  return { rows, remoto, sign: (u: string | null) => (user = u) };
}

let n = 0;
let srv: ReturnType<typeof server>;
beforeEach(() => {
  srv = server();
  // Il servizio di sincronizzazione ascolta finestra e pagina: qui bastano gusci vuoti.
  const target = { addEventListener: () => {}, removeEventListener: () => {} };
  vi.stubGlobal('window', target);
  vi.stubGlobal('document', {
    ...target,
    visibilityState: 'visible',
    documentElement: { removeAttribute: () => {} },
  });
});

async function services(name: string, opts: { signOutFails?: boolean } = {}) {
  const db = new HanziDb(name);
  const repo = new DexieArchiveRepository(db, 'test');
  await repo.init();
  const auth = {
    getUser: async () => ((await srv.remoto.utente()) ? { email: 'x' } : null),
    onAuthChange: () => () => {},
    signOut: async () => {
      if (!opts.signOutFails) srv.sign(null);
    },
  } as unknown as RemoteBackupService;
  const bridge = new BridgeService(repo, new Ponte(`ponte-${name}`));
  const sync = new SyncService(
    repo,
    bridge,
    auth,
    srv.remoto,
    portaStudio(db, {
      onChange: () => repo.refresh(),
      deviceId: () => repo.getDeviceId(),
    }),
  );
  return { db, repo, bridge, sync, backup: new BackupScheduler(repo, auth) };
}

describe('Elimina tutto', () => {
  it('i numeri della schermata sono quelli veri', async () => {
    const { repo } = await services(`erase-${++n}`);
    await repo.createLemma(word);
    expect(await repo.eraseSummary()).toEqual({
      words: 1,
      answers: 0,
      days: 0,
      texts: 0,
      audio: 0,
      safetyCopies: 0,
      everOnline: false,
    });
  });

  it('toglie archivio, eventi, mascotte e copie; il server resta intero e a un nuovo accesso i dati tornano', async () => {
    const name = `erase-${++n}`;
    const s = await services(name);
    await s.repo.createLemma(word);
    await s.repo.pond.activate({ level: 1 });
    await s.repo.createSafetyCopy('restore');
    await s.sync.start();
    await s.sync.run();
    expect(s.sync.getStatus().phase).toBe('done');
    const before = structuredClone([...srv.rows.entries()]);
    expect(before.some(([k]) => k.startsWith('studio|lemmas|'))).toBe(true);

    await eraseEverything(s);

    expect(await Dexie.exists(name)).toBe(false);
    expect(await Dexie.exists(`${name}-copie`)).toBe(false);
    expect([...srv.rows.entries()]).toEqual(before);

    // Riaperta, l'app è come nuova.
    const again = await services(name);
    expect((await again.repo.countLemmas()).total).toBe(0);
    expect(await again.repo.pond.state()).toBeNull();
    expect(await again.db.events.count()).toBe(0);

    // Chi rientra con lo stesso account ritrova tutto, e niente viene segnato come eliminato.
    srv.sign('io');
    await again.sync.start();
    await again.sync.run();
    expect(again.sync.getStatus().phase).toBe('done');
    expect((await again.repo.countLemmas()).total).toBe(1);
    expect([...srv.rows.values()].filter((r) => r.eliminato)).toEqual([]);
    again.sync.stop();
  });

  it('se l’uscita dall’account non riesce si ferma prima di cancellare', async () => {
    const s = await services(`erase-${++n}`, { signOutFails: true });
    await s.repo.createLemma(word);
    await expect(eraseEverything(s)).rejects.toBeInstanceOf(StillSignedInError);
    expect((await s.repo.countLemmas()).total).toBe(1);
  });
});
