// Trasforma qualunque errore (Error, oggetto di Supabase, testo) in un messaggio leggibile, mai "[object Object]".
const FIELDS = [
  'message',
  'error_description',
  'msg',
  'details',
  'hint',
  'code',
] as const;

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message || e.name;
  if (typeof e === 'string') return e || 'errore sconosciuto';
  if (e && typeof e === 'object') {
    const o = e as Record<string, unknown>;
    const parts = FIELDS.map((k) => o[k]).filter(
      (v): v is string => typeof v === 'string' && v.trim() !== '',
    );
    const unique = [...new Set(parts)];
    if (unique.length) return unique.join(' — ');
    try {
      const json = JSON.stringify(e);
      if (json && json !== '{}') return json;
    } catch {
      // oggetto non serializzabile: si usa il testo generico qui sotto
    }
  }
  return 'errore sconosciuto';
}
