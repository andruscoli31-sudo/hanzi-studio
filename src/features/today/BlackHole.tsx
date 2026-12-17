// Buco nero al centro di Oggi: al tocco vibra, si scuote e lo spazio viene risucchiato; poi si apre Brain.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const BRAIN_PATH = '/brain';
/** Durata dell'animazione in millisecondi; deve coincidere con la CSS in global.css. */
const BLACK_HOLE_MS = 1800;
/** Vibrazione a turbolenze: pause e colpi irregolari (millisecondi). */
const TURBULENCE = [60, 40, 110, 30, 70, 50, 160, 40, 90, 30, 220];

function spiralPath(turns = 5, steps = 160): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const angle = f * turns * 2 * Math.PI;
    const r = 104 * (1 - f) + 8;
    const x = 120 + r * Math.cos(angle);
    const y = 120 + r * Math.sin(angle);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}

const SPIRAL = spiralPath();
const PARTICLES = Array.from({ length: 14 }, (_, i) => ({
  r: 40 + ((i * 37) % 70),
  size: 1.2 + ((i * 13) % 30) / 10,
  delay: -((i * 0.37) % 4),
  dur: 3 + ((i * 0.61) % 3),
  hue: i % 3,
}));

export function BlackHole() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [entering, setEntering] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const enter = () => {
    if (entering) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return navigate(BRAIN_PATH);
    navigator.vibrate?.(TURBULENCE);
    setEntering(true);
    timer.current = window.setTimeout(() => navigate(BRAIN_PATH), BLACK_HOLE_MS);
  };

  return (
    <div className={`blackhole${entering ? ' blackhole--enter' : ''}`}>
      <button
        type="button"
        className="blackhole__button"
        onClick={enter}
        aria-label={t('blackhole.label')}
      >
        <svg
          className="blackhole__stage"
          viewBox="0 0 240 240"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <radialGradient id="bh-halo" cx="50%" cy="50%" r="50%">
              <stop offset="40%" stopColor="#000" />
              <stop offset="62%" stopColor="#7b3cff" stopOpacity="0.55" />
              <stop offset="80%" stopColor="#ff5a1f" stopOpacity="0.35" />
              <stop offset="100%" stopColor="transparent" />
            </radialGradient>
            <linearGradient id="bh-disk" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="#ffb347" />
              <stop offset="50%" stopColor="#ff3d7f" />
              <stop offset="100%" stopColor="#5ad1ff" />
            </linearGradient>
            <linearGradient id="bh-spiral" x1="0" x2="1">
              <stop offset="0%" stopColor="#fff3c4" />
              <stop offset="60%" stopColor="#ff7a45" />
              <stop offset="100%" stopColor="#7b3cff" />
            </linearGradient>
            <filter id="bh-blur" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>
          <circle className="bh-halo" cx="120" cy="120" r="118" fill="url(#bh-halo)" />
          <ellipse
            className="bh-disk bh-disk--back"
            cx="120"
            cy="120"
            rx="112"
            ry="28"
            fill="none"
            stroke="url(#bh-disk)"
            strokeWidth="10"
            filter="url(#bh-blur)"
            opacity="0.8"
          />
          <g className="bh-spin">
            <path
              d={SPIRAL}
              fill="none"
              stroke="url(#bh-spiral)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
          <ellipse
            className="bh-disk bh-disk--front"
            cx="120"
            cy="120"
            rx="108"
            ry="24"
            fill="none"
            stroke="url(#bh-disk)"
            strokeWidth="4"
            opacity="0.95"
          />
          <g className="bh-particles">
            {PARTICLES.map((p, i) => (
              <g
                key={i}
                className="bh-orbit"
                style={{ animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` }}
              >
                <circle
                  cx={120 + p.r}
                  cy="120"
                  r={p.size}
                  className={`bh-particle bh-particle--${p.hue}`}
                />
              </g>
            ))}
          </g>
          <circle
            className="bh-lens"
            cx="120"
            cy="120"
            r="46"
            fill="none"
            stroke="#fff"
            strokeWidth="1.2"
          />
          <circle cx="120" cy="120" r="30" fill="#000" />
        </svg>
        <span className="blackhole__flash" aria-hidden="true" />
      </button>
      <p className="blackhole__hint muted small">{t('blackhole.hint')}</p>
    </div>
  );
}
