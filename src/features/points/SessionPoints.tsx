// Fine sessione: punti di questa sessione e totale di oggi.
import { useTranslation } from 'react-i18next';
import { sumPoints } from '../../core/points';
import { PointsStrip } from './PointsStrip';
import { usePointsToday } from './usePoints';

export function SessionPoints({ sessionId }: { sessionId?: string }) {
  const { t } = useTranslation();
  const points = usePointsToday();
  if (!points) return null;
  const mine = sumPoints(points.scored.filter((s) => s.sessionId === sessionId)).total;
  return (
    <div className="session-points">
      {sessionId && (
        <p className="session-points__line">
          {t('points.session')} <strong data-testid="session-points">+{mine}</strong>
        </p>
      )}
      <PointsStrip points={points.total} goal={points.goal} to="/punti" />
    </div>
  );
}
