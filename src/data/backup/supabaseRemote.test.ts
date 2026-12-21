// @vitest-environment node
// Test del vero client Supabase contro un server finto locale: richieste, autenticazione e colonne della migrazione SQL.
import { createServer } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ArchiveSnapshot } from '../../core/model';
import { SupabaseBackupService } from './supabaseRemote';
import { errorMessage } from '../../core/errorMessage';
import { HanziDb, SCHEMA_VERSION } from '../db';
import { DexieArchiveRepository } from '../dexieRepository';
import { BackupScheduler } from './scheduler';

// Colonne della tabella "backups" lette dalla migrazione SQL versionata.
const sql = readFileSync('supabase/migrations/0001_backups.sql', 'utf-8');
const tableBody = sql.slice(sql.indexOf('create table'), sql.indexOf(');'));
const BASE_COLUMNS = [
  ...tableBody.matchAll(/^\s+([a-z_]+)\s+(?:uuid|timestamptz|text|integer|jsonb)/gm),
].map((m) => m[1]);
// …e quelle aggiunte dalla 0003 (dispositivo).
const sqlDevice = readFileSync('supabase/migrations/0003_backups_device.sql', 'utf-8');
const ADDED_COLUMNS = [...sqlDevice.matchAll(/add column if not exists ([a-z_]+)/g)].map(
  (m) => m[1],
);
/** Colonne che il server finto conosce: senza la 0003 manca `device_id`. */
let COLUMNS = [...BASE_COLUMNS, ...ADDED_COLUMNS];

/** Errore come lo dà PostgREST quando una colonna non esiste. */
class UnknownColumn extends Error {
  constructor(
    column: string,
    readonly code: string,
  ) {
    super(
      code === 'PGRST204'
        ? `Could not find the '${column}' column of 'backups' in the schema cache`
        : `column backups.${column} does not exist`,
    );
  }
}

const USER_ID = '11111111-1111-4111-8111-111111111111';
const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const TOKEN = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({
  sub: USER_ID,
  email: 'me@example.com',
  role: 'authenticated',
  aud: 'authenticated',
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.${b64url({ firma: 'finta' })}`;

interface Row {
  id: string;
  user_id: string;
  created_at: string;
  app_version: string;
  schema_version: number;
  lemma_count: number;
  payload: unknown;
  device_id?: string | null;
}

let server: Server;
let base = '';
let rows: Row[] = [];
const requests: { method: string; path: string; auth: string; apikey: string }[] = [];
let n = 0;
let failNext: { status: number; body: unknown } | null = null;

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => resolve(data));
  });
}

function pick(row: Row, select: string | null): Partial<Row> {
  if (!select || select === '*') return row;
  const cols = select.split(',').map((c) => c.trim());
  for (const c of cols) if (!COLUMNS.includes(c)) throw new UnknownColumn(c, '42703');
  return Object.fromEntries(cols.map((c) => [c, row[c as keyof Row]]));
}

beforeAll(async () => {
  server = createServer(async (req, res) => {
    const url = new URL(req.url!, 'http://x');
    requests.push({
      method: req.method!,
      path: url.pathname + url.search,
      auth: String(req.headers.authorization ?? ''),
      apikey: String(req.headers.apikey ?? ''),
    });
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === '/auth/v1/user') {
      return send(200, {
        id: USER_ID,
        email: 'me@example.com',
        aud: 'authenticated',
        role: 'authenticated',
      });
    }
    if (url.pathname !== '/rest/v1/backups') return send(404, { message: 'not found' });
    // Come la RLS: senza il token dell'utente non si vede né si scrive nulla.
    if (req.headers.authorization !== `Bearer ${TOKEN}`)
      return send(401, { message: 'jwt mancante' });
    if (failNext) {
      const f = failNext;
      failNext = null;
      return send(f.status, f.body);
    }
    const single = String(req.headers.accept ?? '').includes('vnd.pgrst.object');
    const select = url.searchParams.get('select');
    try {
      if (req.method === 'POST') {
        const body = JSON.parse(await readBody(req));
        for (const k of Object.keys(body))
          if (!COLUMNS.includes(k)) throw new UnknownColumn(k, 'PGRST204');
        if ('user_id' in body || 'id' in body)
          throw new Error('id e user_id li decide il database');
        const row: Row = {
          id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
          user_id: USER_ID,
          created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(),
          ...body,
        };
        rows.push(row);
        return send(201, single ? pick(row, select) : [pick(row, select)]);
      }
      let list = [...rows];
      const idEq = url.searchParams.get('id');
      if (idEq?.startsWith('eq.')) list = list.filter((r) => r.id === idEq.slice(3));
      if (idEq?.startsWith('in.(')) {
        const ids = idEq.slice(4, -1).split(',');
        list = list.filter((r) => ids.includes(r.id));
      }
      const deviceEq = url.searchParams.get('device_id');
      if (deviceEq) {
        if (!COLUMNS.includes('device_id')) throw new UnknownColumn('device_id', '42703');
        list = list.filter((r) => `eq.${r.device_id}` === deviceEq);
      }
      if (url.searchParams.get('order') === 'created_at.desc') {
        list.sort((a, b) => b.created_at.localeCompare(a.created_at));
      }
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = url.searchParams.get('limit');
      list = list.slice(offset, limit ? offset + Number(limit) : undefined);
      if (req.method === 'DELETE') {
        rows = rows.filter((r) => !list.includes(r));
        return send(204, null);
      }
      if (single)
        return list.length === 1 ? send(200, pick(list[0], select)) : send(406, {});
      return send(
        200,
        list.map((r) => pick(r, select)),
      );
    } catch (e) {
      return send(400, {
        message: (e as Error).message,
        code: e instanceof UnknownColumn ? e.code : undefined,
      });
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
});

afterAll(() => server.close());

function snapshot(lemmas: number): ArchiveSnapshot {
  return {
    format: 'hanzi-studio-archive',
    formatVersion: 1,
    schemaVersion: 1,
    appVersion: '0.2.0',
    exportedAt: '2026-01-01T00:00:00.000Z',
    deviceId: 'dev',
    data: {
      lemmas: Array.from({ length: lemmas }, (_, i) => ({ id: String(i) })) as never,
      examples: [],
      categories: [],
      tags: [],
      lemmaTags: [],
      mediaAssets: [],
      events: [],
    },
  };
}

describe('SupabaseBackupService (client vero, server finto)', () => {
  it('la migrazione SQL definisce le colonne usate dal codice', () => {
    expect(BASE_COLUMNS).toEqual([
      'id',
      'user_id',
      'created_at',
      'app_version',
      'schema_version',
      'lemma_count',
      'payload',
    ]);
    expect(ADDED_COLUMNS).toEqual(['device_id']);
  });

  it('senza accesso non risulta nessun utente', async () => {
    const svc = new SupabaseBackupService({ url: base, anonKey: 'chiave-anon-di-prova' });
    expect(await svc.getUser()).toBeNull();
  });

  it('invia, elenca, scarica e pulisce i backup con il token dell’utente', async () => {
    const svc = new SupabaseBackupService({ url: base, anonKey: 'chiave-anon-di-prova' });
    const client = await (
      svc as unknown as { client(): Promise<SupabaseClient> }
    ).client();
    const { error } = await client.auth.setSession({
      access_token: TOKEN,
      refresh_token: 'r',
    });
    expect(error).toBeNull();
    expect(await svc.getUser()).toEqual({ email: 'me@example.com' });

    const info = await svc.upload(snapshot(3), 'dev-a');
    expect(info).toMatchObject({ appVersion: '0.2.0', lemmaCount: 3 });
    expect(rows[0]).toMatchObject({
      user_id: USER_ID,
      schema_version: 1,
      lemma_count: 3,
    });

    for (let i = 0; i < 4; i++) await svc.upload(snapshot(i), 'dev-a');
    const list = await svc.list();
    expect(list).toHaveLength(5);
    expect(list[0].createdAt > list[4].createdAt).toBe(true); // dal più recente

    const fetched = await svc.fetch(info.id);
    expect(fetched.data.lemmas).toHaveLength(3);

    expect(await svc.prune('dev-a', { keep: 2, keepDays: 0 })).toBe(3);
    expect((await svc.list()).map((b) => b.id)).toEqual(
      list.slice(0, 2).map((b) => b.id),
    );

    const rest = requests.filter((r) => r.path.startsWith('/rest/'));
    expect(
      rest.every(
        (r) => r.auth === `Bearer ${TOKEN}` && r.apikey === 'chiave-anon-di-prova',
      ),
    ).toBe(true);
  });
});

describe('backup di più dispositivi (client vero, server finto)', () => {
  const login = async () => {
    const svc = new SupabaseBackupService({ url: base, anonKey: 'chiave-anon-di-prova' });
    const client = await (
      svc as unknown as { client(): Promise<SupabaseClient> }
    ).client();
    await client.auth.setSession({ access_token: TOKEN, refresh_token: 'r' });
    return svc;
  };
  const owners = () => rows.map((r) => r.device_id ?? '—').sort();
  const rule = { keep: 2, keepDays: 1 };

  it('la pulizia tocca solo le righe del proprio dispositivo', async () => {
    rows = [];
    const svc = await login();
    for (let i = 0; i < 4; i++) {
      await svc.upload(snapshot(1), 'dev-a');
      await svc.upload(snapshot(1), 'dev-b');
    }
    rows.push({ ...rows[0], id: 'senza-dispositivo', device_id: null });
    expect((await svc.list()).map((b) => b.deviceId)).toContain('dev-b');
    expect(await svc.prune('dev-a', rule)).toBe(2);
    expect(owners()).toEqual(['dev-a', 'dev-a', 'dev-b', 'dev-b', 'dev-b', 'dev-b', '—']);
  });

  it('senza la colonna sul server il backup funziona e non si cancella nulla', async () => {
    rows = [];
    COLUMNS = [...BASE_COLUMNS];
    try {
      const svc = await login();
      for (let i = 0; i < 4; i++) await svc.upload(snapshot(1), 'dev-a');
      expect((await svc.list()).map((b) => b.deviceId)).toEqual([null, null, null, null]);
      expect(await svc.prune('dev-a', rule)).toBe(0);
      expect(rows).toHaveLength(4);
    } finally {
      COLUMNS = [...BASE_COLUMNS, ...ADDED_COLUMNS];
    }
  });

  it('un altro errore del server non viene scambiato per la colonna mancante', async () => {
    const svc = await login();
    failNext = { status: 400, body: { message: 'altro', code: 'PGRST204' } };
    await expect(svc.upload(snapshot(1), 'dev-a')).rejects.toThrow('altro');
  });
});

// La migrazione deve funzionare anche su una tabella già esistente e dare i permessi all'app.
describe('migrazione 0001_backups.sql', () => {
  const USED_COLUMNS = [
    'app_version',
    'schema_version',
    'lemma_count',
    'payload',
    'created_at',
    'id',
  ];

  it('crea o aggiunge ogni colonna usata dal codice di invio', () => {
    for (const col of USED_COLUMNS) expect(BASE_COLUMNS).toContain(col);
    for (const col of BASE_COLUMNS.filter((c) => c !== 'id')) {
      expect(sql).toMatch(new RegExp(`add column if not exists ${col}\\b`));
    }
  });

  it('dà select, insert e delete al ruolo authenticated (altrimenti "permission denied")', () => {
    expect(sql).toMatch(
      /grant\s+select,\s*insert,\s*delete\s+on\s+public\.backups\s+to\s+authenticated/i,
    );
  });

  it('si può rieseguire: ogni policy viene prima rimossa se esiste', () => {
    const policies = [...sql.matchAll(/create policy "([a-z_]+)"/g)].map((m) => m[1]);
    expect(policies.length).toBe(3);
    for (const p of policies) expect(sql).toContain(`drop policy if exists "${p}"`);
  });
});

// Gli errori devono arrivare all'interfaccia leggibili: prima comparivano come "[object Object]".
describe('messaggi di errore del backup', () => {
  const cfg = () => ({ url: base, anonKey: 'chiave-anon-di-prova' });
  const login = async (svc: SupabaseBackupService) => {
    const client = await (
      svc as unknown as { client(): Promise<SupabaseClient> }
    ).client();
    await client.auth.setSession({ access_token: TOKEN, refresh_token: 'r' });
  };

  it('errorMessage non produce mai "[object Object]"', () => {
    expect(errorMessage(new Error('rete'))).toBe('rete');
    expect(
      errorMessage({ message: 'permission denied for table backups', code: '42501' }),
    ).toBe('permission denied for table backups — 42501');
    expect(errorMessage({ foo: 1 })).toBe('{"foo":1}');
    expect(errorMessage({})).toBe('errore sconosciuto');
    expect(errorMessage(undefined)).toBe('errore sconosciuto');
  });

  it('senza sessione non invia nulla e lo dice chiaramente', async () => {
    const svc = new SupabaseBackupService(cfg());
    const before = requests.length;
    await expect(svc.upload(snapshot(1), 'dev-a')).rejects.toThrow(
      /sessione.*assente o scaduta/i,
    );
    expect(
      requests.slice(before).filter((r) => r.path.startsWith('/rest/')),
    ).toHaveLength(0);
  });

  it('un errore del database (permission denied) arriva con messaggio e codice', async () => {
    const svc = new SupabaseBackupService(cfg());
    await login(svc);
    rows = [];
    failNext = {
      status: 403,
      body: { message: 'permission denied for table backups', code: '42501' },
    };
    const err = await svc.upload(snapshot(1), 'dev-a').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe('permission denied for table backups — 42501');
  });

  it('se il server non è raggiungibile il messaggio dice perché', async () => {
    const svc = new SupabaseBackupService({ url: 'http://127.0.0.1:1', anonKey: 'k' });
    await login(svc);
    const err = await svc.upload(snapshot(1), 'dev-a').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).not.toContain('[object Object]');
    expect((err as Error).message.length).toBeGreaterThan(5);
  });
});

// Il ripasso (stati SRS, storico, sessioni) deve arrivare nel backup remoto, non solo nell'esportazione locale.
describe('backup remoto con il ripasso', () => {
  it('una risposta di ripasso fa partire il backup e il JSON salvato contiene stati e storico', async () => {
    rows = [];
    const svc = new SupabaseBackupService({ url: base, anonKey: 'chiave-anon-di-prova' });
    const client = await (
      svc as unknown as { client(): Promise<SupabaseClient> }
    ).client();
    await client.auth.setSession({ access_token: TOKEN, refresh_token: 'r' });

    const repo = new DexieArchiveRepository(new HanziDb('test-backup-srs'), '0.3.0');
    await repo.init();
    await repo.setSetting('backup.lastAt', '2026-01-01T00:00:00.000Z'); // non è il primo accesso
    const scheduler = new BackupScheduler(repo, svc, { delayMs: 20, retryMs: 20 });
    await scheduler.start();

    const lemma = await repo.createLemma({
      simplified: '书',
      pinyin: 'shu1',
      meaningsIt: ['libro'],
      meaningsEn: [],
      partOfSpeech: null,
      hskLevel: 1,
      notes: '',
      categoryId: null,
      tags: [],
    });
    await expect.poll(() => rows.length, { timeout: 3000 }).toBeGreaterThan(0);
    const before = rows.length;
    const session = await repo.startSession('today', 1);
    await repo.recordReview({
      lemmaId: lemma.id,
      competency: 'recognition',
      rating: 3,
      responseMs: 4000,
      sessionId: session.id,
    });
    await expect.poll(() => rows.length, { timeout: 3000 }).toBeGreaterThan(before);
    scheduler.stop();

    const last = rows[rows.length - 1];
    const payload = last.payload as ArchiveSnapshot;
    expect(payload.schemaVersion).toBe(SCHEMA_VERSION);
    expect(payload.data.srsStates).toHaveLength(1);
    expect(payload.data.srsStates![0]).toMatchObject({
      lemmaId: lemma.id,
      competency: 'recognition',
    });
    expect(payload.data.reviews).toHaveLength(1);
    expect(payload.data.sessions).toHaveLength(1);
    expect(payload.data.events.map((e) => e.type)).toContain('review.answered');

    // E si può ripristinare da quel backup su un archivio vuoto.
    const other = new DexieArchiveRepository(
      new HanziDb('test-backup-srs-restore'),
      '0.3.0',
    );
    await other.init();
    await other.restoreSnapshot(await svc.fetch(last.id), 'backup di prova');
    expect(await other.db.srsStates.count()).toBe(1);
    expect(await other.db.reviews.count()).toBe(1);
  });
});
