// Grafici di Statistiche (P2): SVG senza librerie, con testo alternativo e valori scritti accanto.
import { useTranslation } from 'react-i18next';
import type { DayOutcome } from '../../core/statsCharts';

/** Ripassi per giorno: inchiostro = ricordate (oggi vermiglio), ocra = non ricordate. Il testo alternativo riassume i giorni. */
export function DailyOutcomesChart({ rows }: { rows: readonly DayOutcome[] }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...rows.map((r) => r.remembered + r.forgotten));
  const W = 320;
  const H = 120;
  const gap = 4;
  const bw = (W - gap * (rows.length - 1)) / rows.length;
  // Circa sette date sotto l'asse, qualunque sia il periodo: con 30 giorni non si sovrappongono.
  const step = Math.max(1, Math.ceil(rows.length / 7));
  const label = (date: string) => {
    const [, m, d] = date.split('-');
    return `${d}/${m}`;
  };
  const summary = rows
    .map((r) => `${label(r.date)}: ${r.remembered} ✓ ${r.forgotten} ✗`)
    .join(', ');
  return (
    <figure className="stats-chart">
      <svg
        viewBox={`0 0 ${W} ${H + 18}`}
        role="img"
        aria-label={`${t('stats.charts.daily.title')}. ${summary}`}
        width="100%"
      >
        {rows.map((r, i) => {
          const x = i * (bw + gap);
          const hOk = (r.remembered / max) * H;
          const hNo = (r.forgotten / max) * H;
          return (
            <g key={r.date}>
              <rect
                x={x}
                y={H - hOk}
                width={bw}
                height={hOk}
                className={
                  i === rows.length - 1
                    ? 'stats-chart__ok stats-chart__ok--today'
                    : 'stats-chart__ok'
                }
              />
              <rect
                x={x}
                y={H - hOk - hNo}
                width={bw}
                height={hNo}
                className="stats-chart__no"
              />
              {(rows.length - 1 - i) % step === 0 && (
                <text
                  x={i === rows.length - 1 ? x + bw : x + bw / 2}
                  y={H + 14}
                  fontSize="9"
                  textAnchor={i === rows.length - 1 ? 'end' : 'middle'}
                  fill="currentColor"
                >
                  {label(r.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="muted small">{t('stats.charts.daily.legend')}</figcaption>
    </figure>
  );
}

export interface BarRow {
  label: string;
  /** 0–100, oppure null se non c'è ancora un dato. */
  percent: number | null;
  detail: string;
  color: string;
}

/** Barre orizzontali con il valore scritto accanto (null = «–»). */
export function HorizontalBars({
  rows,
  title,
}: {
  rows: readonly BarRow[];
  title: string;
}) {
  return (
    <ul className="hbars" aria-label={title}>
      {rows.map((row) => (
        <li key={row.label} className="hbars__row">
          <span className="hbars__label">{row.label}</span>
          <span className="hbars__track" aria-hidden="true">
            <span
              className="hbars__fill"
              style={{ width: `${row.percent ?? 0}%`, background: row.color }}
            />
          </span>
          <span className="hbars__value">{row.detail}</span>
        </li>
      ))}
    </ul>
  );
}
