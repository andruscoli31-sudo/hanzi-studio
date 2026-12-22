// Backup remoto su Supabase: login con link magico e tabella "backups" (protetta da RLS per utente).
import type { SupabaseClient } from '@supabase/supabase-js';
import { backupsToPrune } from '../../core/backupRetention';
import type { DatedBackup, RetentionRule } from '../../core/backupRetention';
import type { ArchiveSnapshot } from '../../core/model';
import type { SupabaseConfig } from './config';
import { authRedirect, insideApk, listenForReturn, openOutside } from './nativeAuth';
import { errorMessage } from '../../core/errorMessage';
import type { RemoteBackupInfo, RemoteBackupService, RemoteUser } from './remote';

interface BackupRow {
  id: string;
  created_at: string;
  app_version: string;
  lemma_count: number;
  device_id?: string | null;
}

const toInfo = (r: BackupRow): RemoteBackupInfo => ({
  id: r.id,
  createdAt: r.created_at,
  appVersion: r.app_version,
  lemmaCount: r.lemma_count,
  deviceId: r.device_id ?? null,
});

const INFO_COLUMNS = 'id, created_at, app_version, lemma_count';
/** Righe lette per volta (limite predefinito dell'API) e cancellate per volta (lunghezza dell'indirizzo). */
const PAGE = 1000;
const DELETE_CHUNK = 100;

/**
 * true se il server non ha ancora la colonna `device_id` (migrazione 0003 non eseguita). Il backup deve
 * funzionare lo stesso: si carica senza dispositivo e non si cancella niente.
 */
const missingDeviceColumn = (error: { code?: string; message?: string } | null) =>
  !!error &&
  (error.code === 'PGRST204' || error.code === '42703') &&
  !!error.message?.includes('device_id');

export class SupabaseBackupService implements RemoteBackupService {
  private clientPromise: Promise<SupabaseClient> | null = null;

  constructor(private readonly config: SupabaseConfig) {}

  /** La libreria si carica solo quando serve, così chi non usa il backup non la scarica. Usato anche dalla sincronizzazione. */
  client(): Promise<SupabaseClient> {
    this.clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) => {
      const client = createClient(this.config.url, this.config.anonKey, {
        auth: { persistSession: true, detectSessionInUrl: true, flowType: 'implicit' },
      });
      listenForReturn(client);
      return client;
    });
    return this.clientPromise;
  }

  /** Il client del database usa il token dell'utente: senza sessione la richiesta partirebbe con la sola chiave anonima. */
  private async authedClient(): Promise<SupabaseClient> {
    const client = await this.client();
    const { data, error } = await client.auth.getSession();
    if (error) throw new Error(`Sessione non leggibile: ${errorMessage(error)}`);
    if (!data.session) {
      throw new Error('Sessione di accesso assente o scaduta: esci e accedi di nuovo.');
    }
    return client;
  }

  async getUser(): Promise<RemoteUser | null> {
    const { data } = await (await this.client()).auth.getSession();
    const email = data.session?.user.email;
    return email ? { email } : null;
  }

  onAuthChange(listener: (user: RemoteUser | null) => void): () => void {
    let unsubscribe = () => {};
    void this.client().then((c) => {
      const { data } = c.auth.onAuthStateChange((_event, session) => {
        const email = session?.user.email;
        listener(email ? { email } : null);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    });
    return () => unsubscribe();
  }

  async signIn(email: string, redirectTo: string): Promise<void> {
    const { error } = await (
      await this.client()
    ).auth.signInWithOtp({
      email,
      options: { emailRedirectTo: authRedirect(redirectTo), shouldCreateUser: true },
    });
    if (error) throw new Error(errorMessage(error));
  }

  async signInWithGoogle(redirectTo: string): Promise<void> {
    const { data, error } = await (
      await this.client()
    ).auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: authRedirect(redirectTo), skipBrowserRedirect: insideApk() },
    });
    if (error) throw new Error(errorMessage(error));
    if (insideApk() && data.url) await openOutside(data.url);
  }

  /** Solo questo dispositivo: gli altri restano collegati e continuano a sincronizzare. */
  async signOut(): Promise<void> {
    await (await this.client()).auth.signOut({ scope: 'local' });
  }

  async upload(snapshot: ArchiveSnapshot, deviceId: string): Promise<RemoteBackupInfo> {
    const client = await this.authedClient();
    const row = {
      app_version: snapshot.appVersion,
      schema_version: snapshot.schemaVersion,
      lemma_count: snapshot.data.lemmas.length,
      payload: snapshot,
    };
    const insert = (values: object, columns: string) =>
      client.from('backups').insert(values).select(columns).single();
    let { data, error } = await insert(
      { ...row, device_id: deviceId },
      `${INFO_COLUMNS}, device_id`,
    );
    if (missingDeviceColumn(error)) ({ data, error } = await insert(row, INFO_COLUMNS));
    if (error) throw new Error(errorMessage(error));
    return toInfo(data as unknown as BackupRow);
  }

  async list(): Promise<RemoteBackupInfo[]> {
    const client = await this.authedClient();
    const select = (columns: string) =>
      client
        .from('backups')
        .select(columns)
        .order('created_at', { ascending: false })
        .limit(PAGE);
    let { data, error } = await select(`${INFO_COLUMNS}, device_id`);
    if (missingDeviceColumn(error)) ({ data, error } = await select(INFO_COLUMNS));
    if (error) throw new Error(errorMessage(error));
    return (data as unknown as BackupRow[]).map(toInfo);
  }

  async fetch(id: string): Promise<ArchiveSnapshot> {
    const { data, error } = await (
      await this.authedClient()
    )
      .from('backups')
      .select('payload')
      .eq('id', id)
      .single();
    if (error) throw new Error(errorMessage(error));
    return (data as { payload: ArchiveSnapshot }).payload;
  }

  async prune(deviceId: string, rule: RetentionRule): Promise<number> {
    const client = await this.authedClient();
    const own: DatedBackup[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await client
        .from('backups')
        .select('id, created_at')
        .eq('device_id', deviceId)
        .order('created_at', { ascending: false })
        .range(from, from + PAGE - 1);
      // Senza la colonna non si sa di chi sono le righe: meglio tenerle tutte.
      if (missingDeviceColumn(error)) return 0;
      if (error) throw new Error(errorMessage(error));
      const page = data as { id: string; created_at: string }[];
      own.push(...page.map((r) => ({ id: r.id, createdAt: r.created_at })));
      if (page.length < PAGE) break;
    }
    const ids = backupsToPrune(own, rule);
    for (let i = 0; i < ids.length; i += DELETE_CHUNK) {
      const { error } = await client
        .from('backups')
        .delete()
        .eq('device_id', deviceId)
        .in('id', ids.slice(i, i + DELETE_CHUNK));
      if (error) throw new Error(errorMessage(error));
    }
    return ids.length;
  }
}
