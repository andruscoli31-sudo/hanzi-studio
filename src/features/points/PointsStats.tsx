// Statistiche: grafico dei punti degli ultimi 14 giorni (il gruppo compare solo se i punti non sono nascosti).
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PointsChart } from './PointsChart';

export function PointsStats() {
  const { t } = useTranslation();
  return (
    <section className="card" aria-labelledby="chart-points">
      <h3 id="chart-points">{t('points.chart')}</h3>
      <PointsChart />
      <Link to="/punti">{t('points.link')}</Link>
    </section>
  );
}
