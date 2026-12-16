// Regola del promemoria di backup locale: banner se non c'è un export da 7 giorni (e non è stato chiuso di recente).
export const REMINDER_INTERVAL_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

export interface ReminderState {
  firstUseAt: string | null;
  lastExportAt: string | null;
  dismissedAt: string | null;
}

export function shouldShowBackupReminder(now: Date, s: ReminderState): boolean {
  const times = [s.firstUseAt, s.lastExportAt, s.dismissedAt]
    .filter((x): x is string => !!x)
    .map((x) => Date.parse(x));
  if (!times.length) return false;
  return now.getTime() - Math.max(...times) >= REMINDER_INTERVAL_DAYS * DAY;
}
