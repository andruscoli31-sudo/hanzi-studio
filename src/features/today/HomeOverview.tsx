// Home (design «Aurora»): intestazione, hero con «Continua ripasso» e buco nero, filtri a chip, striscia dei numeri, piano di oggi e progressi.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Flame,
  Pencil,
  History,
  Sparkles,
  Play,
  Target,
  Clock,
} from 'lucide-react';
import type { Goal, HomeProgress } from '../../core/homeProgress';
import { ringFraction } from '../../core/homeProgress';
import type { SessionPlan } from '../../core/studyQueue';
import type { CategoryWithCount, TodayStats } from '../../data/repository';
import { categoryLabel, categoryTree } from '../archive/labels';
import { COMPETENCIES } from '../../core/model';
import { useStudySettings } from '../../app/useStudySettings';

interface Props {
  canStart: boolean;
  goals: Goal[];
  progress: HomeProgress;
  streak: number;
  categories: CategoryWithCount[];
  plan: SessionPlan;
  stats: TodayStats;
  newLimit: number;
  reasonLine: string;
  /** Il buco nero, mostrato in alto a destra nella hero. */
  blackHole: ReactNode;
  writingTarget: number;
}

const RING_RADIUS = 20;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function HomeOverview({
  canStart,
  goals,
  progress,
  streak,
  categories,
  plan,
  stats,
  newLimit,
  reasonLine,
  blackHole,
}: Props) {
  const { t } = useTranslation();
  const { settings } = useStudySettings();
  const [categoryId, setCategoryId] = useState('');
  const fraction = ringFraction(goals);
  const done = goals.reduce((sum, g) => sum + Math.min(g.done, g.target), 0);
  const total = goals.reduce((sum, g) => sum + g.target, 0);
  const newGoal = goals.find((g) => g.key === 'new') ?? { done: 0, target: newLimit };
  const todayQuery = new URLSearchParams({ modo: 'oggi' });
  if (categoryId) todayQuery.set('cat', categoryId);
  const cats = categories.map((c) => c.category);
  const due = plan.dueTotal;
  const writingDue = plan.dueByCompetency.writing ?? 0;
  const writingGoal = goals.find((g) => g.key === 'writing') ?? { done: 0, target: 0 };

  return (
    <section className="home" aria-labelledby="home-overview-title">
      <h2 id="home-overview-title" className="visually-hidden">
        {t('home.overview.title')}
      </h2>

      <div className="home-hero">
        <span className="home-hero__orb home-hero__orb--a" aria-hidden="true" />
        <span className="home-hero__orb home-hero__orb--b" aria-hidden="true" />
        <span className="home-hero__glyph" aria-hidden="true" lang="zh-CN">
          学
        </span>
        <div className="home-hero__top">
          <div className="home-hero__lead">
            <p className="home-hero__kicker">
              <Target aria-hidden="true" size={14} /> {t('home.plan.title')}
            </p>
            <p className="home-hero__meta">{t('home.hero.due', { count: due })}</p>
            {plan.estimatedMinutes > 0 && (
              <p className="home-hero__time">
                <Clock aria-hidden="true" size={14} />{' '}
                {t('today.plan.minutes', { count: plan.estimatedMinutes })}
              </p>
            )}
          </div>
          <div className="home-hero__bh">{blackHole}</div>
        </div>
        {canStart ? (
          <Link
            className="home-hero__cta"
            to={`/allenamento/sessione?${todayQuery.toString()}`}
          >
            <Play aria-hidden="true" size={20} fill="currentColor" />
            {t('home.actions.review')}
          </Link>
        ) : (
          <p className="home-hero__none">{t('home.actions.nothing')}</p>
        )}
        {reasonLine && (
          <p className="home-hero__reason" data-testid="reason">
            {reasonLine}
          </p>
        )}

        <div className="home-chips">
          <label className="home-chip home-chip--select">
            <span className="visually-hidden">{t('home.filter.label')}</span>
            <select
              id="home-filter"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">{t('home.filter.all')}</option>
              {categoryTree(categories).map(({ category }) => (
                <option key={category.id} value={category.id}>
                  {categoryLabel(cats, category.id)}
                </option>
              ))}
            </select>
          </label>
          <Link
            className="home-chip"
            to="/allenamento/sessione?modo=allenamento&c=writing&nuovi=0"
          >
            <Pencil aria-hidden="true" size={14} /> {t('home.actions.writing')} (
            {writingDue})
          </Link>
          <Link className="home-chip" to="/allenamento/sessione?modo=extra">
            <Sparkles aria-hidden="true" size={14} /> {t('home.actions.infinite')}
          </Link>
        </div>
      </div>

      <div className="home-numbers">
        <div className="home-tile home-tile--streak">
          <span className="home-tile__icon">
            <Flame aria-hidden="true" size={22} />
          </span>
          <div data-testid="home-streak">
            <strong>{t('home.streakValue', { count: streak })}</strong>
            <span className="home-tile__label">{t('home.streakLabel')}</span>
          </div>
        </div>
        <div className="home-tile home-tile--ring">
          <svg viewBox="0 0 48 48" className="home-tile__ring" aria-hidden="true">
            <defs>
              <linearGradient id="home-ring-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--hue-teal)" />
                <stop offset="100%" stopColor="var(--hue-lime)" />
              </linearGradient>
            </defs>
            <circle cx="24" cy="24" r={RING_RADIUS} className="home-ring__track" />
            <circle
              cx="24"
              cy="24"
              r={RING_RADIUS}
              className="home-ring__value"
              stroke="url(#home-ring-grad)"
              strokeDasharray={`${RING_LENGTH * fraction} ${RING_LENGTH}`}
              transform="rotate(-90 24 24)"
            />
          </svg>
          <div>
            <strong>{Math.round(fraction * 100)}%</strong>
            <span className="home-tile__label">
              {t('home.ring.done', { done, total })}
            </span>
          </div>
        </div>
        <div className="home-tile home-tile--new">
          <span className="home-tile__icon">
            <BookOpen aria-hidden="true" size={22} />
          </span>
          <div>
            <strong>
              {newGoal.done} / {newGoal.target}
            </strong>
            <span className="home-tile__label">{t('home.newWords')}</span>
          </div>
        </div>
      </div>

      <div className="card home-plan" aria-labelledby="plan-title">
        <div className="home-plan__head">
          <h2 id="plan-title">{t('home.plan.title')}</h2>
          <Link to="/allenamento" className="muted small">
            {t('home.plan.detail')}
          </Link>
        </div>
        <ul className="home-plan__list" data-testid="home-goals">
          <li className="home-plan__row home-plan__row--due">
            <span className="home-plan__icon">
              <History aria-hidden="true" size={20} />
            </span>
            <span className="home-plan__text">
              <strong>{t('home.plan.due')}</strong>
              <span className="muted small" data-testid="due-total">
                {plan.dueTotal === 0
                  ? t('today.plan.dueNone')
                  : COMPETENCIES.filter(
                      (c) =>
                        settings?.competencies.includes(c) && plan.dueByCompetency[c] > 0,
                    )
                      .map(
                        (c) =>
                          `${t(`study.competency.${c}`)}: ${plan.dueByCompetency[c]}`,
                      )
                      .join(' · ')}
              </span>
            </span>
            {plan.errorLemmas > 0 && (
              <span className="home-plan__badge">
                {t('home.plan.critical', { count: plan.errorLemmas })}
              </span>
            )}
          </li>
          <li className="home-plan__row home-plan__row--new">
            <span className="home-plan__icon">
              <BookOpen aria-hidden="true" size={20} />
            </span>
            <span className="home-plan__text">
              <strong>{t('home.plan.newWords')}</strong>
              <span className="muted small" data-testid="new-available">
                {t('today.plan.newValue', { count: plan.newAvailable, limit: newLimit })}
              </span>
            </span>
            <span className="home-plan__progress">
              <span className="muted small">
                {newGoal.done} / {newGoal.target}
              </span>
              <span className="home-plan__bar" aria-hidden="true">
                <span
                  style={{
                    width: `${newGoal.target ? Math.min(100, (newGoal.done / newGoal.target) * 100) : 0}%`,
                  }}
                />
              </span>
            </span>
          </li>
          <li className="home-plan__row home-plan__row--writing">
            <span className="home-plan__icon">
              <Pencil aria-hidden="true" size={20} />
            </span>
            <span className="home-plan__text">
              <strong>{t('home.plan.writing')}</strong>
              <span className="muted small">
                {t('home.plan.writingPending', { count: writingDue })}
              </span>
            </span>
            <span className="home-plan__progress">
              <span className="muted small" data-testid="writing-goal">
                {writingGoal.done} / {writingGoal.target}
              </span>
              <span className="home-plan__bar" aria-hidden="true">
                <span
                  style={{
                    width: `${writingGoal.target ? Math.min(100, (writingGoal.done / writingGoal.target) * 100) : 0}%`,
                  }}
                />
              </span>
            </span>
          </li>
        </ul>
        {!canStart && <p className="muted small">{t('today.nothing')}</p>}
      </div>

      <div className="card home-today" aria-labelledby="home-progress-title">
        <h2 id="home-progress-title">{t('home.today.title')}</h2>
        <div className="home-today__stats">
          <p className="home-today__stat">
            <span className="home-today__label">{t('home.today.cards')}</span>
            <strong data-testid="cards-seen">{stats.cardsSeen}</strong>
          </p>
          <p className="home-today__stat">
            <span className="home-today__label">{t('home.today.sessions')}</span>
            <strong data-testid="sessions-done">{stats.sessionsCompleted}</strong>
          </p>
        </div>
        <p className="home-today__chips">
          <span className="home-today__chip home-today__chip--learned">
            {t('home.progress.learned', { count: progress.learnedToday })}
          </span>
          <span className="home-today__chip home-today__chip--consolidated">
            {t('home.progress.consolidated', { count: progress.consolidatedToday })}
          </span>
        </p>
      </div>
    </section>
  );
}
