// Schermata Oggi: saluto, piano del giorno (ripassi in scadenza, nuovi lemmi, tempo), motivo della selezione e avvio.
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
import { HomeOverview } from './HomeOverview';
import { BlackHole } from './BlackHole';
import { useStudySettings } from '../../app/useStudySettings';
import { COMPETENCIES } from '../../core/model';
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
  const [data, stats] = await Promise.all([
    repo.loadStudyData(now),
    repo.getTodayStats(now),
  ]);
  const plan = buildSessionPlan(data, {
    now,
    newPerDay: settings.newCardsPerDay,
    sessionMinutes: settings.sessionMinutes,
    enabled: settings.competencies,
  });
  return { plan, stats, lemmaCount: data.lemmas.length };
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
        <div className="card">
          <h2>{t('today.emptyArchive.title')}</h2>
          <p>{t('today.emptyArchive.text')}</p>
          <div className="toolbar">
            <Link className="button" to="/archivio/nuovo">
              {t('today.emptyArchive.cta')}
            </Link>
            <Link className="button button--secondary" to="/archivio">
              {t('nav.archive')}
            </Link>
          </div>
        </div>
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
      <h1>{greeting}</h1>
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

      {home && data && (
        <HomeOverview
          canStart={data.plan.items.length > 0}
          categories={home.categories}
          progress={home.progress}
          streak={home.streak}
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
        />
      )}

      <BlackHole spit={spit} />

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

      <div className="card" aria-labelledby="plan-title">
        <h2 id="plan-title">{t('today.plan.title')}</h2>
        <dl className="info-list">
          <dt>{t('today.plan.due')}</dt>
          <dd data-testid="due-total">
            {plan.dueTotal === 0 ? (
              t('today.plan.dueNone')
            ) : (
              <ul className="plain-list">
                {COMPETENCIES.filter(
                  (c) => settings.competencies.includes(c) && plan.dueByCompetency[c] > 0,
                ).map((c) => (
                  <li key={c}>
                    {t(`study.competency.${c}`)}: {plan.dueByCompetency[c]}
                  </li>
                ))}
              </ul>
            )}
          </dd>
          <dt>{t('today.plan.new')}</dt>
          <dd data-testid="new-available">
            {t('today.plan.newValue', {
              count: plan.newAvailable,
              limit: settings.newCardsPerDay,
            })}
          </dd>
          <dt>{t('today.plan.time')}</dt>
          <dd>
            {plan.items.length
              ? t('today.plan.minutes', { count: plan.estimatedMinutes })
              : '—'}
          </dd>
        </dl>
        {reason && (
          <p className="today__reason" data-testid="reason">
            {reason}
          </p>
        )}
        {plan.items.length === 0 && (
          <>
            <p>{t('today.nothing')}</p>
            <Link className="button button--secondary" to="/allenamento">
              {t('nav.train')}
            </Link>
          </>
        )}
      </div>

      <div className="card" aria-labelledby="status-title">
        <h2 id="status-title">{t('today.status.title')}</h2>
        <dl className="info-list">
          <dt>{t('today.status.cardsSeen')}</dt>
          <dd data-testid="cards-seen">{stats.cardsSeen}</dd>
          <dt>{t('today.status.sessions')}</dt>
          <dd data-testid="sessions-done">{stats.sessionsCompleted}</dd>
        </dl>
      </div>
    </section>
  );
}
