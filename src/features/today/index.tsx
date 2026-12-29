// Schermata Oggi: saluto, piano del giorno (ripassi in scadenza, nuovi lemmi, tempo), motivo della selezione e avvio.
import { CatalogInvite } from '../catalog/CatalogInvite';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import type { HskAutoAddSummary } from '../../core/hskAuto';
import {
  dailyGoals,
  readWritingGoal,
  SETTING_WRITING_GOAL,
} from '../../core/homeProgress';
import { TodayContent } from '../activities/TodayContent';
import { HomePoints } from '../points/HomePoints';
import { HomeOverview } from './HomeOverview';
import { BlackHole } from './BlackHole';
import { InteractiveCard } from '../bridge/InteractiveCard';
import { NewsCard } from '../bridge/NewsTour';
import { spokenListeningReady } from '../../app/speech';
import { useStudySettings } from '../../app/useStudySettings';
import { buildSessionPlan } from '../../core/studyQueue';
import type { SessionPlan } from '../../core/studyQueue';
import type { StudySettings } from '../../core/studySettings';
import type { ArchiveRepository, TodayStats } from '../../data/repository';

interface TodayData {
  plan: SessionPlan;
  stats: TodayStats;
  lemmaCount: number;
}

async function loadToday(
  repo: ArchiveRepository,
  settings: StudySettings,
): Promise<TodayData> {
  const now = new Date();
  const [loaded, stats, syntheticVoice] = await Promise.all([
    repo.loadStudyData(now),
    repo.getTodayStats(now),
    spokenListeningReady(settings),
  ]);
  const data = { ...loaded, syntheticVoice };
  const plan = buildSessionPlan(data, {
    now,
    newPerDay: settings.newCardsPerDay,
    sessionMinutes: settings.sessionMinutes,
    enabled: settings.competencies,
  });
  return { plan, stats, lemmaCount: data.lemmas.length };
}

/** Saluto in cinese per la colonna verticale accanto al titolo (elemento editoriale, non tradotto). */
const GREETING_ZH = {
  morning: '早上好',
  afternoon: '下午好',
  evening: '晚上好',
} as const;

/** Titolo della Home: saluto, data e colonna verticale con il saluto in cinese. */
function GreetingHead({ title, language }: { title: string; language: string }) {
  const now = new Date();
  return (
    <header className="greeting">
      <div>
        <h1>{title}</h1>
        <p className="greeting__date">
          {now.toLocaleDateString(language, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </p>
      </div>
      <p className="greeting__zh" lang="zh-CN" aria-hidden="true">
        {GREETING_ZH[greetingKey(now.getHours())]}
      </p>
    </header>
  );
}

function greetingKey(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export function TodayPage() {
  // Tornando da Brain il buco nero «sputa» l'energia verso Oggi.
  const spit = Boolean((useLocation().state as { spit?: boolean } | null)?.spit);
  const { t, i18n } = useTranslation();
  const { settings } = useStudySettings();
  const { repo } = useData();
  // Aggiunta automatica delle parole HSK: a ogni apertura, se le parole nuove sono sotto la soglia.
  useEffect(() => {
    void repo.autoAddHskWords();
  }, [repo]);
  // Frase di benvenuto personalizzata dall'IA, se importata.
  const { data: greetingSetting } = useRepoQuery(
    (r) =>
      r.getSetting<Record<string, { zh: string; pinyin: string; it: string }>>(
        'home.greeting',
      ),
    [],
  );
  const { data: autoAdded } = useRepoQuery(
    (r) => r.getSetting<HskAutoAddSummary>('hsk.autoAdd.last'),
    [],
  );
  const { data } = useRepoQuery(
    async (repo) => (settings ? loadToday(repo, settings) : undefined),
    [settings],
  );
  const { data: home } = useRepoQuery(async (repo) => {
    const [progress, streak, writing, categories] = await Promise.all([
      repo.getHomeProgress(),
      repo.getStreakDays(),
      repo.getSetting<number>(SETTING_WRITING_GOAL),
      repo.listCategories(),
    ]);
    return {
      progress,
      streak,
      writingTarget: readWritingGoal(writing),
      categories,
    };
  }, []);

  const greeting = t(`today.greeting.${greetingKey(new Date().getHours())}`);
  if (!settings || !data) {
    return (
      <section>
        <h1>{greeting}</h1>
        <p>{t('common.loading')}</p>
      </section>
    );
  }

  const { plan, stats, lemmaCount } = data;
  if (lemmaCount === 0) {
    return (
      <section>
        <h1>{greeting}</h1>
        <TodayContent />
        <CatalogInvite />
        <div className="card">
          <h2>{t('today.emptyArchive.title')}</h2>
          <p>{t('today.emptyArchive.text')}</p>
          <div className="toolbar">
            <Link className="button button--secondary" to="/archivio/nuovo">
              {t('today.emptyArchive.cta')}
            </Link>
            <Link className="button button--secondary" to="/archivio">
              {t('nav.archive')}
            </Link>
          </div>
        </div>
        <NewsCard />
        <InteractiveCard />
      </section>
    );
  }

  // Motivo della selezione, in una riga: solo i gruppi presenti nella sessione.
  const parts: string[] = [];
  if (plan.plannedByBucket.due)
    parts.push(t('today.reason.due', { count: plan.plannedByBucket.due }));
  if (plan.errorLemmas) parts.push(t('today.reason.errors', { count: plan.errorLemmas }));
  if (plan.plannedByBucket.weak)
    parts.push(t('today.reason.weak', { count: plan.plannedByBucket.weak }));
  if (plan.plannedByBucket.new)
    parts.push(t('today.reason.new', { count: plan.plannedByBucket.new }));
  const reason = parts.length
    ? t('today.reason.include', { list: parts.join(', ') })
    : '';

  return (
    <section>
      <GreetingHead title={greeting} language={i18n.language} />
      {greetingSetting && (
        <p className="greeting-line" data-testid="greeting-line">
          <span lang="zh-CN">
            {greetingSetting[greetingKey(new Date().getHours())]?.zh}
          </span>{' '}
          <span className="muted">
            {greetingSetting[greetingKey(new Date().getHours())]?.it}
          </span>
        </p>
      )}

      <HomePoints />
      <TodayContent />
      {home && data && (
        <HomeOverview
          canStart={data.plan.items.length > 0}
          categories={home.categories}
          progress={home.progress}
          streak={home.streak}
          plan={plan}
          stats={stats}
          newLimit={settings.newCardsPerDay}
          reasonLine={reason}
          writingTarget={home.writingTarget}
          goals={dailyGoals(
            {
              newTarget: settings.newCardsPerDay,
              reviewTarget:
                data.plan.plannedByBucket.due +
                data.plan.plannedByBucket.error +
                data.plan.plannedByBucket.weak,
              writingTarget: home.writingTarget,
            },
            home.progress,
          )}
          blackHole={<BlackHole spit={spit} />}
        />
      )}

      <NewsCard />
      <InteractiveCard />

      {autoAdded && autoAdded.count > 0 && (
        <div
          className="card"
          aria-labelledby="hsk-auto-title"
          data-testid="hsk-auto-summary"
        >
          <h2 id="hsk-auto-title">{t('hsk.today.title')}</h2>
          <p>
            {t('hsk.today.summary', {
              count: autoAdded.count,
              levels:
                autoAdded.toLevel === 7 && autoAdded.fromLevel === 7
                  ? t('hsk.today.levelBand')
                  : autoAdded.fromLevel === autoAdded.toLevel
                    ? t('hsk.today.levelOne', { level: autoAdded.fromLevel })
                    : t('hsk.today.levelRange', {
                        from: autoAdded.fromLevel,
                        to: autoAdded.toLevel,
                      }),
              date: new Date(autoAdded.at).toLocaleDateString(i18n.language),
            })}
          </p>
          <div className="toolbar">
            <Link className="button button--secondary" to="/archivio/hsk">
              {t('hsk.today.link')}
            </Link>
            <Link className="button button--secondary" to="/archivio/bozze">
              {t('hsk.today.drafts')}
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
