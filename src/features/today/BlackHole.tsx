// Buco nero su Oggi: un tocco fa entrare l'utente nel buco e apre la schermata del documento d'analisi.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const ANALYSIS_PATH = '/analisi';
/** Durata dell'animazione in millisecondi; deve coincidere con la CSS in global.css. */
const BLACK_HOLE_MS = 1200;

/** Spirale di punti attorno al centro (viewBox 200×200): più giri, raggio che si restringe verso il centro. */
function spiralPath(turns = 4, steps = 120): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const angle = f * turns * 2 * Math.PI;
    const r = 92 * (1 - f) + 6;
    const x = 100 + r * Math.cos(angle);
    const y = 100 + r * Math.sin(angle);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}

const SPIRAL = spiralPath();

export function BlackHole() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [entering, setEntering] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const enter = () => {
    if (entering) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return navigate(ANALYSIS_PATH);
    setEntering(true);
    timer.current = window.setTimeout(() => navigate(ANALYSIS_PATH), BLACK_HOLE_MS);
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
          viewBox="0 0 200 200"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <radialGradient id="bh-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#000" />
              <stop offset="45%" stopColor="#000" />
              <stop offset="70%" stopColor="var(--accent, #6d4aff)" stopOpacity="0.55" />
              <stop offset="100%" stopColor="transparent" />
            </radialGradient>
          </defs>
          <circle cx="100" cy="100" r="98" fill="url(#bh-glow)" />
          <path
            className="blackhole__spiral"
            d={SPIRAL}
            fill="none"
            stroke="var(--accent, #6d4aff)"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.85"
          />
          <circle cx="100" cy="100" r="18" fill="#000" />
        </svg>
      </button>
      <p className="blackhole__hint muted small">{t('blackhole.hint')}</p>
    </div>
  );
}
