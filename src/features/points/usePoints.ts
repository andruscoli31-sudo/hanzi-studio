// Hook: punti di oggi, ricalcolati a ogni risposta. `null` finché si caricano o se sono nascosti.
import { useRepoQuery } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import type { PointsToday } from '../../data/repository';

export function usePointsToday(): PointsToday | null {
  const today = useToday();
  const { data } = useRepoQuery((r) => r.getPointsToday(), [today]);
  return data?.shown ? data : null;
}
