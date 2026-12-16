// Lettura della configurazione Supabase dalle variabili d'ambiente (mai chiavi nel codice).
export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/** Restituisce la configurazione solo se entrambe le variabili sono presenti, altrimenti null. */
export function readSupabaseConfig(
  env: Record<string, string | undefined> = import.meta.env,
): SupabaseConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
