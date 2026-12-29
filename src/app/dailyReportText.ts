// Resoconto per il tutor, pronto da copiare: un solo punto che raccoglie dati, impostazioni, versione e nota.
import { buildDailyReport } from '../core/dailyReport';
import type { DailyReport } from '../core/dailyReport';
import { reportMarkdown } from '../core/dailyReportMarkdown';
import type { DataServices } from '../data';
import { getAppInfo } from './appInfo';
import { listeningSources } from './wordRecordings';
import { loadStudySettings } from './useStudySettings';

/** Le due parti facoltative: si scelgono prima di copiare. */
export interface ReportParts {
  answers: boolean;
  note: string;
}

export async function loadReport(
  { repo, sync }: Pick<DataServices, 'repo' | 'sync'>,
  date: string,
  include: ReportParts,
): Promise<DailyReport> {
  const [data, settings] = await Promise.all([
    repo.loadDailyReportData(),
    loadStudySettings(repo),
  ]);
  const sources = await listeningSources(data.lemmas, settings);
  const { version, commit } = getAppInfo();
  return buildDailyReport(
    { ...data, ...sources },
    {
      date,
      // Lo stesso confine di giorno del resto dell'app: quello del dispositivo.
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      now: new Date(),
      app: { version, commit },
      settings,
      syncPhase: sync.getStatus().phase,
      include,
    },
  );
}

export const prepareReport = async (
  services: Pick<DataServices, 'repo' | 'sync'>,
  date: string,
  include: ReportParts,
): Promise<string> => reportMarkdown(await loadReport(services, date, include));
