// Statistiche: grafico dei punti degli ultimi 14 giorni, se i punti non sono nascosti.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PointsChart } from './PointsChart';
import { usePointsToday } from './usePoints';

export function PointsStats() {
  const { t } = useTranslation();
  if (!usePointsToday()) return null;
  return (
    <section className="card" aria-labelledby="chart-points">
      <h2 id="chart-points">
        {t('points.chart')}{' '}
        <span className="stats-zh" aria-hidden="true" lang="zh-CN">
          积分
        </span>
      </h2>
      <PointsChart />
      <Link to="/punti">{t('points.link')}</Link>
    </section>
  );
}
