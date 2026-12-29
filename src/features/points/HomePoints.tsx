// Home: fascia con i punti di oggi e la dinastia raggiunta, se i punti non sono nascosti.
import { PointsStrip } from './PointsStrip';
import { usePointsToday } from './usePoints';

export function HomePoints() {
  const points = usePointsToday();
  if (!points) return null;
  return <PointsStrip points={points.total} goal={points.goal} to="/dinastie" />;
}
