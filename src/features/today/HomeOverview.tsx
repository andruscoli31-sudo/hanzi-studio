// Parte alta della Home: anello con l'avanzamento, serie di giorni, pulsanti di avvio, filtro, obiettivi e progressi di oggi.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Goal, HomeProgress } from '../../core/homeProgress';
import { ringFraction } from '../../core/homeProgress';
import type { CategoryWithCount } from '../../data/repository';
import { categoryLabel, categoryTree } from '../archive/labels';

interface Props {
  /** Se il piano di oggi ha elementi: solo allora si può avviare il ripasso. */
  canStart: boolean;
  goals: Goal[];
  progress: HomeProgress;
  streak: number;
  categories: CategoryWithCount[];
}

const RING_RADIUS = 54;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function HomeOverview({ canStart, goals, progress, streak, categories }: Props) {
  const { t } = useTranslation();
  const [categoryId, setCategoryId] = useState('');
  const fraction = ringFraction(goals);
  const done = goals.reduce((sum, g) => sum + Math.min(g.done, g.target), 0);
  const total = goals.reduce((sum, g) => sum + g.target, 0);
  // La categoria dà precedenza alle parole nuove di quella categoria (vedi la coda); i ripassi non cambiano.
  const todayQuery = new URLSearchParams({ modo: 'oggi' });
  if (categoryId) todayQuery.set('cat', categoryId);
  const cats = categories.map((c) => c.category);

  return (
    <section className="home-overview" aria-labelledby="home-overview-title">
      <h2 id="home-overview-title" className="visually-hidden">
        {t('home.overview.title')}
      </h2>
      <div className="home-overview__top">
        <figure className="home-ring">
          <svg
            viewBox="0 0 120 120"
            role="img"
            aria-label={t('home.ring.alt', { done, total })}
          >
            <circle cx="60" cy="60" r={RING_RADIUS} className="home-ring__track" />
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS}
              className="home-ring__value"
              strokeDasharray={`${RING_LENGTH * fraction} ${RING_LENGTH}`}
              transform="rotate(-90 60 60)"
            />
          </svg>
          <figcaption className="home-ring__label">
            <strong>{Math.round(fraction * 100)}%</strong>
            <span className="muted">{t('home.ring.done', { done, total })}</span>
          </figcaption>
        </figure>
        <div className="home-streak" data-testid="home-streak">
          <strong>{streak}</strong>
          <span>{t('home.streak', { count: streak })}</span>
        </div>
      </div>

      <div className="home-actions">
        {canStart ? (
          <Link
            className="button home-actions__primary"
            to={`/allenamento/sessione?${todayQuery.toString()}`}
          >
            {t('home.actions.review')}
          </Link>
        ) : (
          <p className="muted">{t('home.actions.nothing')}</p>
        )}
        <div className="home-actions__secondary">
          <Link
            className="button button--secondary"
            to="/allenamento/sessione?modo=extra"
          >
            {t('home.actions.infinite')}
          </Link>
          <Link
            className="button button--secondary"
            to="/allenamento/sessione?modo=allenamento&c=writing&nuovi=0"
          >
            {t('home.actions.writing')}
          </Link>
        </div>
      </div>

      <div className="home-filter">
        <label className="field__label" htmlFor="home-filter">
          {t('home.filter.label')}
        </label>
        <select
          id="home-filter"
          className="input"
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
        <p className="field__hint">{t('home.filter.hint')}</p>
      </div>

      <div className="card" aria-labelledby="home-goals-title">
        <h2 id="home-goals-title">{t('home.goals.title')}</h2>
        <ul className="plain-list" data-testid="home-goals">
          {goals.map((g) => {
            const missing = Math.max(0, g.target - g.done);
            return (
              <li key={g.key}>
                <strong>{t(`home.goals.${g.key}`)}</strong>: {g.done} / {g.target}{' '}
                <span className="muted">
                  {missing > 0
                    ? t('home.goals.missing', { count: missing })
                    : t('home.goals.reached')}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="field__hint">{t('home.goals.hint')}</p>
      </div>

      <div className="card" aria-labelledby="home-progress-title">
        <h2 id="home-progress-title">{t('home.progress.title')}</h2>
        <ul className="plain-list" data-testid="home-progress">
          <li>{t('home.progress.learned', { count: progress.learnedToday })}</li>
          <li>
            {t('home.progress.consolidated', { count: progress.consolidatedToday })}
          </li>
        </ul>
      </div>
    </section>
  );
}
