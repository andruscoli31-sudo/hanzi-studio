// Pagina Statistiche: indicatori di base calcolati in locale (solo numeri, barre in CSS e griglia di costanza).
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { computeStats } from '../../core/stats';
import type { HskRow, StatsSummary } from '../../core/stats';
import type { Lemma } from '../../core/model';
import type { ArchiveRepository } from '../../data/repository';

interface StatsView {
  summary: StatsSummary;
  lemmaById: Map<string, Lemma>;
  now: Date;
}

async function loadStats(repo: ArchiveRepository): Promise<StatsView> {
  const now = new Date();
  const data = await repo.loadStatsData(now);
  return {
    summary: computeStats(data, now),
    lemmaById: new Map(data.lemmas.map((l) => [l.id, l])),
    now,
  };
}

/** Barra semplice: larghezza proporzionale, il valore è sempre scritto anche in testo. */
function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="stat-bar" role="img" aria-label={label}>
      <div className="stat-bar__fill" style={{ width: `${percent}%` }} />
    </div>
  );
}

function HskRowView({ row }: { row: HskRow }) {
  const { t } = useTranslation();
  const label = row.level ? `HSK ${row.level}` : t('stats.hsk.noLevel');
  const value = t('stats.hsk.learnedOf', { learned: row.learned, total: row.total });
  return (
    <li className="stat-row" data-testid={`hsk-${row.level ?? 'none'}`}>
      <span className="stat-row__label">{label}</span>
      <span className="stat-row__value">{value}</span>
      <Bar value={row.learned} max={row.total} label={`${label}: ${value}`} />
    </li>
  );
}

function dayLabel(date: string, lang: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang, {
    day: 'numeric',
    month: 'long',
  });
}

function level(count: number): 0 | 1 | 2 | 3 {
  if (count === 0) return 0;
  if (count < 5) return 1;
  if (count < 15) return 2;
  return 3;
}

export function StatsPage() {
  const { t, i18n } = useTranslation();
  const { data } = useRepoQuery(loadStats, []);

  if (!data) {
    return (
      <section>
        <h1>{t('nav.stats')}</h1>
        <p>{t('common.loading')}</p>
      </section>
    );
  }

  const { summary: s, lemmaById } = data;
  const todayKey = s.grid[s.grid.length - 1]?.date;

  return (
    <section className="stats">
      <h1>{t('nav.stats')}</h1>
      <p className="muted">{t('stats.intro')}</p>

      <div className="stats__grid">
        <div className="card" aria-labelledby="stats-summary">
          <h2 id="stats-summary">{t('stats.summary.title')}</h2>
          <dl className="info-list">
            <dt>{t('stats.summary.total')}</dt>
            <dd data-testid="lemmas-total">{s.lemmas.total}</dd>
            <dt>{t('stats.summary.active')}</dt>
            <dd data-testid="lemmas-active">{s.lemmas.active}</dd>
            <dt>{t('stats.summary.archived')}</dt>
            <dd data-testid="lemmas-archived">{s.lemmas.archived}</dd>
          </dl>
        </div>

        <div className="card" aria-labelledby="stats-hsk">
          <h2 id="stats-hsk">{t('stats.hsk.title')}</h2>
          <p className="muted small">{t('stats.hsk.hint')}</p>
          <ul className="plain-list stat-rows">
            {s.hsk.levels.map((row) => (
              <HskRowView key={row.level} row={row} />
            ))}
            {s.hsk.noLevel.total > 0 && <HskRowView row={s.hsk.noLevel} />}
          </ul>
        </div>

        <div className="card" aria-labelledby="stats-review">
          <h2 id="stats-review">{t('stats.review.title')}</h2>
          <dl className="info-list">
            <dt>{t('stats.review.today')}</dt>
            <dd data-testid="reviews-today">{s.counts.today}</dd>
            <dt>{t('stats.review.last7')}</dt>
            <dd data-testid="reviews-7">{s.counts.last7}</dd>
            <dt>{t('stats.review.last30')}</dt>
            <dd data-testid="reviews-30">{s.counts.last30}</dd>
            <dt>{t('stats.review.accuracy')}</dt>
            <dd data-testid="accuracy">
              {s.accuracy.percent === null
                ? t('stats.review.insufficient', { count: s.accuracy.trials })
                : t('stats.review.accuracyValue', {
                    percent: s.accuracy.percent,
                    count: s.accuracy.trials,
                  })}
            </dd>
            <dt>{t('stats.review.overdue')}</dt>
            <dd data-testid="due-overdue">{s.due.overdue}</dd>
            <dt>{t('stats.review.next7')}</dt>
            <dd data-testid="due-next7">{s.due.next7}</dd>
          </dl>
          <p className="muted small">{t('stats.review.hint')}</p>
        </div>

        <div className="card" aria-labelledby="stats-extra">
          <h2 id="stats-extra">{t('stats.extra.title')}</h2>
          <dl className="info-list">
            <dt>{t('stats.review.today')}</dt>
            <dd data-testid="extra-today">{s.extra.today}</dd>
            <dt>{t('stats.review.last7')}</dt>
            <dd data-testid="extra-7">{s.extra.last7}</dd>
            <dt>{t('stats.review.last30')}</dt>
            <dd data-testid="extra-30">{s.extra.last30}</dd>
          </dl>
          <p className="muted small">{t('stats.extra.hint')}</p>
        </div>

        <div className="card" aria-labelledby="stats-production">
          <h2 id="stats-production">{t('stats.production.title')}</h2>
          <dl className="info-list">
            <dt>{t('stats.production.total')}</dt>
            <dd data-testid="production-total">{s.production.total}</dd>
            <dt>{t('stats.production.correct')}</dt>
            <dd data-testid="production-correct">{s.production.correct}</dd>
            <dt>{t('stats.production.wrong')}</dt>
            <dd data-testid="production-wrong">{s.production.wrong}</dd>
            <dt>{t('stats.production.unverified')}</dt>
            <dd data-testid="production-unverified">{s.production.unverified}</dd>
            <dt>{t('stats.production.contests')}</dt>
            <dd data-testid="production-contests">{s.production.contests}</dd>
          </dl>
        </div>

        <div className="card" aria-labelledby="stats-consistency">
          <h2 id="stats-consistency">{t('stats.consistency.title')}</h2>
          <dl className="info-list">
            <dt>{t('stats.consistency.streak')}</dt>
            <dd data-testid="streak">
              {t('stats.consistency.days', { count: s.streak })}
            </dd>
            <dt>{t('stats.consistency.active')}</dt>
            <dd data-testid="active-days">
              {t('stats.consistency.activeOf', {
                count: s.activeDays,
                total: s.grid.length,
              })}
            </dd>
          </dl>
          <ol className="activity-grid" aria-label={t('stats.consistency.gridLabel')}>
            {s.grid.map((day) => (
              <li
                key={day.date}
                className="activity-grid__cell"
                data-level={level(day.count)}
                data-today={day.date === todayKey ? 'true' : undefined}
                title={`${dayLabel(day.date, i18n.language)}: ${t('stats.consistency.answers', { count: day.count })}`}
              >
                <span className="sr-only">
                  {dayLabel(day.date, i18n.language)}:{' '}
                  {t('stats.consistency.answers', { count: day.count })}
                </span>
              </li>
            ))}
          </ol>
          <p className="muted small">{t('stats.consistency.legend')}</p>
        </div>

        <div className="card" aria-labelledby="stats-time">
          <h2 id="stats-time">{t('stats.time.title')}</h2>
          <dl className="info-list">
            <dt>{t('stats.time.last7')}</dt>
            <dd data-testid="minutes-7">
              {t('stats.time.minutes', { count: s.minutes7 })}
            </dd>
          </dl>
          <p className="muted small">{t('stats.time.hint')}</p>
        </div>

        <div className="card" aria-labelledby="stats-errors">
          <h2 id="stats-errors">{t('stats.errors.title')}</h2>
          {s.errors.length === 0 ? (
            <p data-testid="errors-empty">{t('stats.errors.empty')}</p>
          ) : (
            <ol className="stat-errors" data-testid="errors-list">
              {s.errors.map((e) => {
                const lemma = lemmaById.get(e.lemmaId);
                if (!lemma) return null;
                return (
                  <li key={e.lemmaId}>
                    <Link
                      to={`/archivio/lemma/${lemma.id}`}
                      className="stat-errors__lemma"
                    >
                      <span className="stat-errors__hanzi" lang="zh-Hans">
                        {lemma.simplified}
                      </span>
                      <span className="pinyin" lang="zh-Latn-pinyin">
                        {lemma.pinyin}
                      </span>
                    </Link>
                    <span className="stat-errors__count">
                      {t('stats.errors.again', { count: e.again })}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
