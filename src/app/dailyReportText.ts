// Testo del resoconto per il tutor, pronto da copiare: un solo punto che raccoglie dati, impostazioni e versione.
import { REPORT_TIME_ZONE, buildDailyReport } from '../core/dailyReport';
import { reportMarkdown } from '../core/dailyReportMarkdown';
import type { DataServices } from '../data';
import { getAppInfo } from './appInfo';
import { spokenListeningReady } from './speech';
import { loadStudySettings } from './useStudySettings';

export async function prepareReport(
  { repo, sync }: Pick<DataServices, 'repo' | 'sync'>,
  date: string,
): Promise<string> {
  const [data, settings] = await Promise.all([
    repo.loadDailyReportData(),
    loadStudySettings(repo),
  ]);
  const syntheticVoice = await spokenListeningReady(settings);
  const { version, commit } = getAppInfo();
  return reportMarkdown(
    buildDailyReport(
      { ...data, syntheticVoice },
      {
        date,
        timeZone: REPORT_TIME_ZONE,
        now: new Date(),
        app: { version, commit },
        settings,
        syncPhase: sync.getStatus().phase,
      },
    ),
  );
}
