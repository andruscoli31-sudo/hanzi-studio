// Punti degli ultimi 14 giorni: una colonna al giorno e la linea dell'obiettivo. SVG senza librerie.
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import { addDays, dayDate } from '../../core/day';

const DAYS = 14;
const W = 320;
const H = 110;
const GAP = 5;

export function PointsChart() {
  const { t, i18n } = useTranslation();
  const today = useToday();
  const { data } = useRepoQuery((r) => r.loadPointsHistory(), [today]);
  if (!data?.shown) return null;
  const rows = Array.from({ length: DAYS }, (_, i) => {
    const day = addDays(today, i + 1 - DAYS);
    return { day, points: day === today ? data.total : (data.byDay.get(day) ?? 0) };
  });
  const max = Math.max(data.goal * 1.1, ...rows.map((r) => r.points));
  const width = (W - GAP * (DAYS - 1)) / DAYS;
  const y = (points: number) => H - (points / max) * H;
  const short = (day: string) =>
    dayDate(day).toLocaleDateString(i18n.language, { day: 'numeric', month: 'numeric' });
  return (
    <figure className="points-chart" data-testid="points-chart">
      <svg
        viewBox={`0 -12 ${W} ${H + 30}`}
        width="100%"
        role="img"
        aria-label={t('points.historyLabel', {
          list: rows.map((r) => `${short(r.day)}: ${r.points}`).join(', '),
        })}
      >
        {rows.map((r, i) => {
          const x = i * (width + GAP);
          const last = i === DAYS - 1;
          return (
            <g key={r.day}>
              <rect
                x={x}
                y={y(r.points)}
                width={width}
                height={H - y(r.points)}
                className={last ? 'points-chart__bar is-today' : 'points-chart__bar'}
              />
              {r.points > 0 && (last || r.points >= data.goal) && (
                <text x={x + width / 2} y={y(r.points) - 3} textAnchor="middle">
                  {r.points}
                </text>
              )}
              {(DAYS - 1 - i) % 3 === 0 && (
                <text
                  x={last ? x + width : x + width / 2}
                  y={H + 13}
                  textAnchor={last ? 'end' : 'middle'}
                >
                  {short(r.day)}
                </text>
              )}
            </g>
          );
        })}
        <line
          x1="0"
          x2={W}
          y1={y(data.goal)}
          y2={y(data.goal)}
          className="points-chart__goal"
        />
      </svg>
      <figcaption className="muted small">{t('points.historyNote')}</figcaption>
    </figure>
  );
}
