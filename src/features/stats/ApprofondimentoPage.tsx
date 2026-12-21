// Approfondimento: grafici SVG (senza librerie) di risposte per giorno ed esiti per competenza, e la spiegazione della griglia di costanza.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { accuracyByCompetency, barHeights } from '../../core/approfondimento';
import { computeStats } from '../../core/stats';
import type { ArchiveRepository } from '../../data/repository';

const CHART_H = 120;
const CHART_W = 300;

async function loadDeep(repo: ArchiveRepository) {
  const now = new Date();
  const data = await repo.loadStatsData(now);
  return {
    summary: computeStats(data, now),
    accuracy: accuracyByCompetency(data.reviews),
  };
}

export function ApprofondimentoPage() {
  const { t, i18n } = useTranslation();
  const { data } = useRepoQuery(loadDeep, []);

  if (!data) return <p>{t('common.loading')}</p>;

  const days = data.summary.grid;
  const heights = barHeights(
    days.map((d) => d.count),
    CHART_H,
  );
  const barW = CHART_W / days.length;

  return (
    <section>
      <p>
        <Link className="back-link" to="/statistiche">
          ← {t('stats.backToStats')}
        </Link>
      </p>
      <h1>{t('stats.deep.title')}</h1>
      <p className="muted">{t('stats.deep.intro')}</p>

      <div className="card">
        <h2>{t('stats.deep.perDay')}</h2>
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H + 16}`}
          role="img"
          aria-label={t('stats.deep.perDayLabel', {
            total: days.reduce((s, d) => s + d.count, 0),
          })}
          className="chart"
          data-testid="chart-per-day"
        >
          {days.map((d, i) => (
            <rect
              key={d.date}
              x={i * barW + 1}
              y={CHART_H - heights[i]}
              width={Math.max(1, barW - 2)}
              height={heights[i]}
              className="chart__bar"
            >
              <title>{`${d.date}: ${d.count}`}</title>
            </rect>
          ))}
          <text x="0" y={CHART_H + 14} className="chart__label">
            {new Date(days[0]?.date ?? '').toLocaleDateString(i18n.language, {
              day: 'numeric',
              month: 'short',
            })}
          </text>
          <text x={CHART_W} y={CHART_H + 14} textAnchor="end" className="chart__label">
            {t('stats.deep.today')}
          </text>
        </svg>
        <p className="muted small">{t('stats.deep.perDayHint')}</p>
      </div>

      <div className="card">
        <h2>{t('stats.deep.accuracy')}</h2>
        {data.accuracy.length === 0 ? (
          <p>{t('stats.deep.none')}</p>
        ) : (
          <ul className="plain-list" data-testid="chart-accuracy">
            {data.accuracy.map((row) => (
              <li key={row.competency} className="bar-row">
                <span className="bar-row__label">
                  {t(`study.competency.${row.competency}`)}
                </span>
                <svg
                  viewBox="0 0 100 10"
                  preserveAspectRatio="none"
                  className="bar-row__svg"
                  role="img"
                  aria-label={t('stats.deep.barLabel', {
                    percent: row.percent,
                    total: row.total,
                  })}
                >
                  <rect x="0" y="0" width="100" height="10" className="chart__track" />
                  <rect
                    x="0"
                    y="0"
                    width={row.percent}
                    height="10"
                    className="chart__fill"
                  />
                </svg>
                <span className="bar-row__value">
                  {t('stats.deep.barValue', { percent: row.percent, total: row.total })}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">{t('stats.deep.accuracyHint')}</p>
      </div>

      <div className="card">
        <h2>{t('stats.deep.gridTitle')}</h2>
        <p>{t('stats.deep.gridText')}</p>
      </div>
    </section>
  );
}
