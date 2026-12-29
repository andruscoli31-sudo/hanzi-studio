// Pannello dei punti di oggi: totale, obiettivo e da dove arrivano. Solo aspetto: i conti stanno in core/points.ts.
import { useTranslation } from 'react-i18next';

export interface PointsRow {
  key: string;
  label: string;
  count: number;
  points: number;
}

export function PointsPanel({
  points,
  goal,
  rows,
}: {
  points: number;
  goal: number;
  rows: readonly PointsRow[];
}) {
  const { t } = useTranslation();
  return (
    <>
      <p className="points-total">
        <strong data-testid="points-today">{points}</strong>
        <span>
          {points >= goal
            ? t('points.goalDone', { goal })
            : t('points.goalMissing', { count: goal - points, goal })}
        </span>
      </p>
      {rows.length === 0 ? (
        <p>{t('points.empty')}</p>
      ) : (
        <table className="points-table" data-testid="points-rows">
          <caption className="visually-hidden">{t('points.where')}</caption>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row">
                  {r.label}
                  <small>{t('points.times', { count: r.count })}</small>
                </th>
                <td>{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
