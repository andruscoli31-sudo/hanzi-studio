// Home editoriale: scheda del ripasso con il numero di carte della sessione, punti, numeri a filetti e obiettivi del giorno.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown, Clock, Flame, Pencil, Sparkles } from 'lucide-react';
import type { HomeProgress } from '../../core/homeProgress';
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
  reasonLine: string;
  /** Il buco nero, mostrato in alto a destra nella hero. */
  blackHole: ReactNode;
  /** Fascia dei punti, sotto il pulsante di studio. */
  points: ReactNode;
  /** I tre obiettivi del giorno. */
  goals: ReactNode;
}

const RING_RADIUS = 24;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function HomeOverview({
  progress,
  streak,
  categories,
  today,
  stats,
  reasonLine,
  blackHole,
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

      {done > 0 && (
        <p className="home-today__notes">
          {t('home.progress.learned', { count: progress.learnedToday })} ·{' '}
          {t('home.progress.consolidated', { count: progress.consolidatedToday })}
        </p>
      )}
    </section>
  );
}
