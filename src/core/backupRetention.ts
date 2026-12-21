// Quali backup remoti di un dispositivo si possono togliere: restano gli ultimi N e l'ultimo di ogni giorno recente.
export interface RetentionRule {
  /** Backup più recenti da tenere comunque. */
  keep: number;
  /** Giorni (con almeno un backup) di cui si tiene l'ultimo. */
  keepDays: number;
}

export interface DatedBackup {
  id: string;
  createdAt: string;
}

/** Giorno di calendario sul dispositivo (non UTC): la sera tardi non finisce nel giorno dopo. */
function localDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Id da togliere tra i backup di UN SOLO dispositivo. Una giornata con molte modifiche produce decine di
 * backup: contarli e basta cancellerebbe tutti i giorni precedenti, per questo si tiene anche uno al giorno.
 */
export function backupsToPrune(
  backups: readonly DatedBackup[],
  { keep, keepDays }: RetentionRule,
): string[] {
  const sorted = [...backups].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const days = new Set<string>();
  return sorted
    .filter((b, i) => {
      const day = localDay(b.createdAt);
      const lastOfDay = !days.has(day);
      days.add(day);
      return i >= keep && !(lastOfDay && days.size <= keepDays);
    })
    .map((b) => b.id);
}
