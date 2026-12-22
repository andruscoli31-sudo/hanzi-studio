// Test della lettura del catalogo (cache, offline, aggiornamenti) e del passaggio delle 12 schede dal codice ai file.
// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_GRAMMAR_IDS, scheduleGrammar } from '../core/grammar';
import { MotoreSincro } from '../ponte/sincro';
import type { RigaRemota } from '../ponte/sincro';
import { HttpCatalogSource } from './catalogo';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';
import { portaStudio } from './sync/portaStudio';

/** Cache Storage in memoria, con le sole operazioni usate. */
function fakeCache() {
  const store = new Map<string, string>();
  const abs = (u: string) => new URL(u, 'http://prova').href;
  return {
    store,
    match: async (u: string) => {
      const hit = store.get(abs(u));
      return hit === undefined ? undefined : new Response(hit);
    },
    put: async (u: string, r: Response) => void store.set(abs(u), await r.text()),
    keys: async () => [...store.keys()].map((url) => ({ url })),
    delete: async (r: { url: string }) => store.delete(r.url),
  };
}

const item = (id: string, simplified: string, retired = false) => ({
  id,
  simplified,
  source: {},
  ...(retired ? { retired } : {}),
});
const envelope = (items: unknown[]) =>
  JSON.stringify({ schema: 'hanzi-studio/catalogo@1', type: 'lemmi', level: 1, items });
const PATH = 'lemmi/lemmi-hsk1-01.json';
let site: Record<string, string>;
let online: boolean;
let cache: ReturnType<typeof fakeCache>;
let requests: string[];
const publish = (version: string, items: unknown[]) => {
  site = {
    '/catalogo/manifest.json': JSON.stringify({
      schema: 'hanzi-studio/catalogo-manifest@1',
      version,
      files: [{ path: PATH, type: 'lemmi', level: 1, count: 1, sha256: version }],
    }),
    [`/catalogo/${PATH}`]: envelope(items),
  };
};

describe('lettura del catalogo', () => {
  beforeEach(() => {
    cache = fakeCache();
    online = true;
    requests = [];
    publish('v1', [item('lem-1', '一'), item('lem-2', '二', true)]);
    vi.stubGlobal('caches', { open: async () => cache });
    vi.stubGlobal('location', { href: 'http://prova/' });
    vi.stubGlobal('fetch', async (u: string) => {
      requests.push(u);
      if (!online) throw new TypeError('offline');
      const body = site[u.split('?')[0]];
      return new Response(body ?? '', { status: body ? 200 : 404 });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('carica solo ciò che serve, una volta, senza le voci ritirate', async () => {
    const c = new HttpCatalogSource('/catalogo/');
    expect((await c.load('lemmi', 1)).map((l) => [l.id, l.level])).toEqual([
      ['lem-1', 1],
    ]);
    await c.load('lemmi', 1);
    expect(await c.load('frasi', 1)).toEqual([]);
    expect(requests).toEqual(['/catalogo/manifest.json', `/catalogo/${PATH}?v=v1`]);
  });

  it('dopo lo scaricamento funziona offline; un errore non resta in memoria', async () => {
    online = false;
    const c = new HttpCatalogSource('/catalogo/');
    await expect(c.load('lemmi', 1)).rejects.toThrow();
    online = true;
    await c.sync();
    online = false;
    expect(await c.load('lemmi', 1)).toHaveLength(1);
    expect(await new HttpCatalogSource('/catalogo/').load('lemmi', 1)).toHaveLength(1);
  });

  it('un aggiornamento arriva, avvisa e toglie i file vecchi', async () => {
    await new HttpCatalogSource('/catalogo/').sync();
    publish('v2', [item('lem-1', '一'), item('lem-3', '三')]);
    const c = new HttpCatalogSource('/catalogo/');
    const seen = vi.fn();
    c.subscribe(seen);
    expect(await c.load('lemmi', 1)).toHaveLength(1);
    await c.sync();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(await c.load('lemmi', 1)).toHaveLength(2);
    expect([...cache.store.keys()].sort()).toEqual([
      `http://prova/catalogo/${PATH}?v=v2`,
      'http://prova/catalogo/manifest.json',
    ]);
    await c.sync();
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('uno scaricamento interrotto lascia in uso la versione completa di prima', async () => {
    await new HttpCatalogSource('/catalogo/').sync();
    publish('v2', [item('lem-3', '三')]);
    delete site[`/catalogo/${PATH}`];
    await expect(new HttpCatalogSource('/catalogo/').sync()).rejects.toThrow();
    online = false;
    const c = new HttpCatalogSource('/catalogo/');
    expect((await c.load('lemmi', 1)).map((l) => l.id)).toEqual(['lem-1']);
  });
});

describe('le 12 schede spostate nel catalogo', () => {
  let clock = Date.parse('2026-12-01T08:00:00.000Z');
  const now = () => new Date(clock);
  let n = 0;
  async function device(name: string) {
    const db = new HanziDb(`catalogo-${++n}`);
    const repo = new DexieArchiveRepository(db, '0.10.0', now);
    await repo.init();
    return { db, repo, name };
  }
  /** Stati e risposte scritti come faceva la versione 0.9, con le schede nel codice. */
  async function oldHistory(db: HanziDb) {
    let k = 0;
    for (const id of INITIAL_GRAMMAR_IDS) {
      const at = new Date('2026-11-20T10:00:00.000Z');
      const state = scheduleGrammar(null, id, 3, at, () => `stato-${id}`);
      await db.grammarStates.put(state);
      await db.grammarReviews.put({
        id: `risposta-${++k}`,
        structureId: id,
        rating: 3,
        answeredAt: at.toISOString(),
        responseMs: 1,
        previousState: null,
        outcome: { steps: [], errors: [] },
      });
    }
  }
  const outcome = { steps: [], errors: [] };

  it('stati e cronologia restano e proseguono, anche tra due dispositivi', async () => {
    const rows = new Map<string, RigaRemota>();
    let seq = 0;
    const remote = {
      utente: async () => 'io',
      scarica: async (app: string, after: number, limit: number) =>
        structuredClone(
          [...rows.values()]
            .filter((r) => r.app === app && (r.seq ?? 0) > after)
            .sort((x, y) => (x.seq ?? 0) - (y.seq ?? 0))
            .slice(0, limit),
        ),
      invia: async (list: RigaRemota[]) => {
        for (const r of structuredClone(list))
          rows.set(`${r.tabella}|${r.id}`, { ...r, seq: ++seq });
        return list.length;
      },
    };
    const a = await device('telefono');
    const b = await device('computer');
    const engine = (d: typeof a) =>
      new MotoreSincro(
        portaStudio(d.db, { onChange: () => d.repo.refresh(), now }),
        remote,
        d.name,
        { nome: `catalogo-motore-${d.name}`, ora: now },
      );
    const engines = [engine(a), engine(b)];
    const round = async () => {
      for (const e of [...engines, ...engines]) {
        clock += 60_000;
        await e.sincronizza();
      }
    };

    await oldHistory(a.db);
    const before = await a.repo.listGrammarStates();
    await round();
    const byId = (s: { structureId: string }[]) =>
      [...s].sort((x, y) => x.structureId.localeCompare(y.structureId));
    expect(byId(await a.repo.listGrammarStates())).toEqual(byId(before));
    expect(byId(await b.repo.listGrammarStates())).toEqual(byId(before));

    // Il secondo dispositivo, con le schede lette dal catalogo, continua la stessa storia.
    clock += 86_400_000;
    for (const structureId of INITIAL_GRAMMAR_IDS)
      await b.repo.recordGrammarReview({
        structureId,
        rating: 3,
        responseMs: 1,
        outcome,
      });
    await round();
    for (const d of [a, b]) {
      const states = await d.repo.listGrammarStates();
      expect(states).toHaveLength(12);
      expect(states.every((s) => s.reps === 2)).toBe(true);
      expect(await d.repo.listGrammarReviews()).toHaveLength(24);
    }
  });
});
