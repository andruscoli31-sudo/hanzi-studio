// Home editoriale: scheda del ripasso con il numero di carte della sessione, punti, numeri a filetti e piano di oggi.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown, Clock, Flame, Pencil, Sparkles } from 'lucide-react';
import type { HomeProgress } from '../../core/homeProgress';
import { queueBreakdown } from '../../core/sessionQueue';
import type { SessionQueue } from '../../core/sessionQueue';
import type { CategoryWithCount, TodayStats } from '../../data/repository';
import { categoryLabel, categoryTree } from '../archive/labels';

interface Props {
  progress: HomeProgress;
  streak: number;
  categories: CategoryWithCount[];
  /** La sessione che parte dal pulsante: il suo numero di carte è l'unico della Home. */
  today: SessionQueue;
  stats: TodayStats;
  newLimit: number;
  reasonLine: string;
  /** Il buco nero, mostrato in alto a destra nella hero. */
  blackHole: ReactNode;
  writingTarget: number;
  /** Fascia dei punti, sotto il pulsante di studio. */
  points: ReactNode;
  /** Obiettivi del giorno, al posto delle tre righe fisse. */
  goals?: ReactNode;
}

const RING_RADIUS = 24;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function HomeOverview({
  progress,
  streak,
  categories,
  today,
  stats,
  newLimit,
  reasonLine,
  blackHole,
  writingTarget,
  points,
  goals,
}: Props) {
  const { t } = useTranslation();
  const [categoryId, setCategoryId] = useState('');
  const { plan, queue } = today;
  const todo = queue.length;
  const done = stats.cardsSeen;
  const fraction = done + todo > 0 ? done / (done + todo) : 0;
  const held = plan.heldBack > 0 && todo === 0;
  const todayQuery = new URLSearchParams({ modo: 'oggi' });
  if (categoryId) todayQuery.set('cat', categoryId);
  const cats = categories.map((c) => c.category);
  const rest = new URLSearchParams(todayQuery);
  rest.set('oltre', '1');
  const newDone = progress.learnedToday;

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
              aria-label={t('home.hero.todo', { count: todo })}
            >
              <strong className="home-hero__count" aria-hidden="true">
                {todo}
              </strong>
              <span aria-hidden="true">{t('home.hero.todoLabel', { count: todo })}</span>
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
        {todo > 0 ? (
          <Link
            className="home-hero__cta"
            to={`/allenamento/sessione?${todayQuery.toString()}`}
          >
            {t('home.actions.review')}
            <span className="home-hero__cta-zh" aria-hidden="true">
              <span lang="zh-CN">开始</span> <ArrowRight size={18} />
            </span>
          </Link>
        ) : held ? (
          <div className="home-hero__none" data-testid="limit-reached">
            <p>{t('home.limit.text')}</p>
            <Link to={`/allenamento/sessione?${rest.toString()}`}>
              {t('study.limit.go')}
            </Link>
          </div>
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
            <Pencil aria-hidden="true" size={14} /> {t('home.actions.writing')}
          </Link>
          <Link className="home-chip" to="/allenamento/sessione?modo=extra">
            <Sparkles aria-hidden="true" size={14} /> {t('home.actions.infinite')}
          </Link>
        </div>
      </div>

      {goals}
      {points}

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
          <span className="home-numbers__label">{t('home.ring.done')}</span>
        </div>
        <div className="home-numbers__cell">
          <strong data-testid="cards-seen">{done}</strong>
          <span className="home-numbers__label">{t('home.today.cards')}</span>
        </div>
      </div>

      {!goals && (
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
                <strong>{t('home.plan.session')}</strong>
                <span className="muted small" data-testid="due-total">
                  {todo === 0
                    ? t('today.plan.dueNone')
                    : queueBreakdown(queue)
                        .map(
                          ({ key, count }) =>
                            `${t(key === 'matching' ? 'settings.review.matching' : `study.competency.${key}`)}: ${count}`,
                        )
                        .join(' · ')}
                </span>
              </span>
            </li>
            <li className="home-plan__row">
              <span className="char-box" aria-hidden="true" lang="zh-CN">
                新
              </span>
              <span className="home-plan__text">
                <strong>{t('home.plan.newWords')}</strong>
                <span className="muted small" data-testid="new-available">
                  {t('home.plan.newLeft', { count: plan.newAvailable })}
                </span>
              </span>
              <span className="home-plan__progress">
                <span className="muted small">
                  {newDone} / {newLimit}
                </span>
                <span className="home-plan__bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${newLimit ? Math.min(100, (newDone / newLimit) * 100) : 0}%`,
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
              </span>
              <span className="home-plan__progress">
                <span className="muted small" data-testid="writing-goal">
                  {progress.writingToday} / {writingTarget}
                </span>
                <span className="home-plan__bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${writingTarget ? Math.min(100, (progress.writingToday / writingTarget) * 100) : 0}%`,
                    }}
                  />
                </span>
              </span>
            </li>
          </ul>
          {done > 0 && (
            <p className="home-today__notes">
              {t('home.progress.learned', { count: progress.learnedToday })} ·{' '}
              {t('home.progress.consolidated', { count: progress.consolidatedToday })}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
