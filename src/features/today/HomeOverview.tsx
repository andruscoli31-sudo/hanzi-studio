// Home editoriale: scheda del ripasso con grande carattere e sigillo, numeri a filetti, piano con caratteri in riquadro, progressi di oggi.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown, Clock, Flame, Pencil, Sparkles } from 'lucide-react';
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

const RING_RADIUS = 24;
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
        <div className="home-hero__grid">
          <div className="home-hero__glyph" aria-hidden="true">
            <span className="home-hero__char" lang="zh-CN">
              学
            </span>
            <span className="seal seal--2x2 home-hero__seal" lang="zh-CN">
              复习
            </span>
          </div>
          <div className="home-hero__lead">
            <p className="kicker">
              <span lang="zh-CN">今日</span> · {t('home.plan.title')}
            </p>
            <p
              className="home-hero__meta"
              aria-label={t('home.hero.due', { count: due })}
            >
              <strong className="home-hero__count" aria-hidden="true">
                {due}
              </strong>
              <span aria-hidden="true">{t('home.hero.dueLabel', { count: due })}</span>
            </p>
            {plan.estimatedMinutes > 0 && (
              <p className="home-hero__time">
                <Clock aria-hidden="true" size={14} />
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
            {t('home.actions.review')}
            <span className="home-hero__cta-zh" aria-hidden="true">
              <span lang="zh-CN">开始</span> <ArrowRight size={18} />
            </span>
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
            <ChevronDown aria-hidden="true" size={14} />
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
        <div className="home-numbers__cell" data-testid="home-streak">
          <Flame aria-hidden="true" className="home-numbers__flame" size={22} />
          <strong>{streak}</strong>
          <span className="home-numbers__label">
            {t('home.streakUnit', { count: streak })} · {t('home.streakLabel')}
          </span>
        </div>
        <div className="home-numbers__cell">
          <span className="home-numbers__enso">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <defs>
                {/* Pennellata: bordo irregolare del cerchio ensō. */}
                <filter id="home-brush">
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.04 0.9"
                    numOctaves="3"
                    seed="8"
                  />
                  <feDisplacementMap in="SourceGraphic" scale="5" />
                </filter>
              </defs>
              <circle cx="32" cy="32" r={RING_RADIUS} className="home-ring__track" />
              <circle
                cx="32"
                cy="32"
                r={RING_RADIUS}
                className="home-ring__value"
                filter="url(#home-brush)"
                strokeDasharray={`${RING_LENGTH * fraction} ${RING_LENGTH}`}
                transform="rotate(-100 32 32)"
              />
            </svg>
            <b>{Math.round(fraction * 100)}%</b>
          </span>
          <span className="home-numbers__label">
            {t('home.ring.done', { done, total })}
          </span>
        </div>
        <div className="home-numbers__cell">
          <strong>
            {newGoal.done}
            <i>/{newGoal.target}</i>
          </strong>
          <span className="home-numbers__label">{t('home.newWords')}</span>
        </div>
      </div>

      <div className="home-plan" aria-labelledby="plan-title">
        <div className="home-plan__head">
          <h2 id="plan-title">{t('home.plan.title')}</h2>
          <Link to="/allenamento" className="muted small">
            {t('home.plan.detail')}
          </Link>
        </div>
        <ul className="home-plan__list" data-testid="home-goals">
          <li className="home-plan__row">
            <span className="char-box" aria-hidden="true" lang="zh-CN">
              复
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
          <li className="home-plan__row">
            <span className="char-box" aria-hidden="true" lang="zh-CN">
              新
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
          <li className="home-plan__row">
            <span className="char-box" aria-hidden="true" lang="zh-CN">
              写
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

      <div className="home-today" aria-labelledby="home-progress-title">
        <h2 id="home-progress-title">{t('home.today.title')}</h2>
        <div className="home-today__stats">
          <p>
            <strong data-testid="cards-seen">{stats.cardsSeen}</strong>
            <span>{t('home.today.cards')}</span>
          </p>
          <p>
            <strong data-testid="sessions-done">{stats.sessionsCompleted}</strong>
            <span>{t('home.today.sessions')}</span>
          </p>
        </div>
        <p className="home-today__notes">
          {t('home.progress.learned', { count: progress.learnedToday })} ·{' '}
          {t('home.progress.consolidated', { count: progress.consolidatedToday })}
        </p>
      </div>
    </section>
  );
}
