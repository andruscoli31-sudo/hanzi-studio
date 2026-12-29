// Il giorno di studio: unico confine per tutta l'app, la mezzanotte del dispositivo. Chiavi AAAA-MM-GG.

const two = (n: number) => String(n).padStart(2, '0');

/** Chiave del giorno in cui cade un istante. */
export function dayKey(d: Date): string {
  return `${String(d.getFullYear()).padStart(4, '0')}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Mezzogiorno del giorno: lontano dai cambi d'ora, va bene per formattare e contare. */
export function dayDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key: string, days: number): string {
  const d = dayDate(key);
  d.setDate(d.getDate() + days);
  return dayKey(d);
}

/** Data vera scritta come AAAA-MM-GG (il 31 febbraio no). */
export function isDayKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    dayKey(dayDate(value)) === value
  );
}

/** Millisecondi alla prossima mezzanotte: le schermate si aggiornano al cambio di giorno. */
export function msToMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}
