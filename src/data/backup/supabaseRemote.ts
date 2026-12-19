// Backup remoto su Supabase: login con link magico e tabella "backups" (protetta da RLS per utente).
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ArchiveSnapshot } from '../../core/model';
import type { SupabaseConfig } from './config';
import { errorMessage } from '../../core/errorMessage';
import type { RemoteBackupInfo, RemoteBackupService, RemoteUser } from './remote';

interface BackupRow {
  id: string;
  created_at: string;
  app_version: string;
  lemma_count: number;
}

const toInfo = (r: BackupRow): RemoteBackupInfo => ({
  id: r.id,
  createdAt: r.created_at,
  appVersion: r.app_version,
  lemmaCount: r.lemma_count,
});

export class SupabaseBackupService implements RemoteBackupService {
  private clientPromise: Promise<SupabaseClient> | null = null;

  constructor(private readonly config: SupabaseConfig) {}

  /** La libreria si carica solo quando serve, così chi non usa il backup non la scarica. */
  private client(): Promise<SupabaseClient> {
    this.clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(this.config.url, this.config.anonKey, {
        auth: { persistSession: true, detectSessionInUrl: true, flowType: 'implicit' },
      }),
    );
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
      options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
    });
    if (error) throw new Error(errorMessage(error));
  }

  async signInWithGoogle(redirectTo: string): Promise<void> {
    const { error } = await (
      await this.client()
    ).auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    if (error) throw new Error(errorMessage(error));
  }

  async signOut(): Promise<void> {
    await (await this.client()).auth.signOut();
  }

  async upload(snapshot: ArchiveSnapshot): Promise<RemoteBackupInfo> {
    const { data, error } = await (
      await this.authedClient()
    )
      .from('backups')
      .insert({
        app_version: snapshot.appVersion,
        schema_version: snapshot.schemaVersion,
        lemma_count: snapshot.data.lemmas.length,
        payload: snapshot,
      })
      .select('id, created_at, app_version, lemma_count')
      .single();
    if (error) throw new Error(errorMessage(error));
    return toInfo(data as BackupRow);
  }

  async list(): Promise<RemoteBackupInfo[]> {
    const { data, error } = await (
      await this.authedClient()
    )
      .from('backups')
      .select('id, created_at, app_version, lemma_count')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw new Error(errorMessage(error));
    return (data as BackupRow[]).map(toInfo);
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

  async prune(keep: number): Promise<number> {
    const client = await this.authedClient();
    const { data, error } = await client
      .from('backups')
      .select('id')
      .order('created_at', { ascending: false })
      .range(keep, keep + 999);
    if (error) throw new Error(errorMessage(error));
    const ids = (data as { id: string }[]).map((r) => r.id);
    if (!ids.length) return 0;
    const { error: delError } = await client.from('backups').delete().in('id', ids);
    if (delError) throw new Error(errorMessage(delError));
    return ids.length;
  }
}
