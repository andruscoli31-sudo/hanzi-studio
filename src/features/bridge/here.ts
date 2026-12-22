// Indirizzo della schermata corrente (per il ritorno) e scrittura del minuto.
/** Indirizzo di questa schermata, da passare come ritorno. */
export function hereUrl(extra: Record<string, string> = {}): string {
  const q = new URLSearchParams(window.location.search);
  q.delete('da');
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  const s = q.toString();
  return `${window.location.pathname}${s ? `?${s}` : ''}`;
}

export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60));
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}
