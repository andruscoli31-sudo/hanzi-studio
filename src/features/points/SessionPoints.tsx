// Fine sessione: punti di questa sessione, dinastia appena raggiunta e totale di oggi.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { climb } from '../../core/dynasties';
import { sumPoints } from '../../core/points';
import { PointsStrip } from './PointsStrip';
import { usePointsToday } from './usePoints';

export function SessionPoints({ sessionId }: { sessionId?: string }) {
  const { t } = useTranslation();
  const points = usePointsToday();
  if (!points) return null;
  const mine = sumPoints(points.scored.filter((s) => s.sessionId === sessionId)).total;
  const now = climb(points.total, points.goal);
  const climbed = now.index > climb(points.total - mine, points.goal).index;
  return (
    <div className="session-points">
      {sessionId && (
        <p className="session-points__line">
          {t('points.session')} <strong data-testid="session-points">+{mine}</strong>
        </p>
      )}
      <PointsStrip points={points.total} goal={points.goal} to="/dinastie" />
      {climbed && (
        <p className="session-points__reached" data-testid="dynasty-reached">
          {t('dynasties.reached', { char: now.current.char, pinyin: now.current.pinyin })}{' '}
          <Link to={`/dinastie?scheda=${now.current.id}`}>{t('dynasties.read')}</Link>
        </p>
      )}
    </div>
  );
}
