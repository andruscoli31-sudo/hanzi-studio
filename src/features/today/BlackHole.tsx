// Buco nero su Oggi: al tocco tutto viene risucchiato verso il centro; al ritorno da Brain l'energia esce al contrario.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SPIT_MS } from './blackHoleTiming';
import { createBlackHoleExperience } from './blackHoleExperience';
import type { BlackHoleHandle } from './blackHoleExperience';

const BRAIN_PATH = '/brain';

/** Il disco di accrescimento realistico: parte interna calda, esterna rossa, lato in avvicinamento più chiaro. */
function particlesFor(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    r: 56 + ((i * 29) % 56),
    size: 0.8 + ((i * 11) % 17) / 10,
    delay: -((i * 0.41) % 3.5),
    dur: 2.8 + ((i * 0.53) % 2.4),
    tone: i % 3,
  }));
}
const PARTICLES = particlesFor(18);

export function BlackHole({ spit = false }: { spit?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [entering, setEntering] = useState(false);
  const experience = useRef<BlackHoleHandle | null>(null);

  useEffect(() => () => experience.current?.destroy(), []);

  const reduceMotion = () =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const enter = () => {
    if (entering) return;
    if (reduceMotion()) return navigate(BRAIN_PATH);
    setEntering(true);
    // Lo schermo viene fotografato, frammentato e risucchiato nel buco nero; poi si va a Brain.
    experience.current = createBlackHoleExperience({
      root: document.getElementById('root') ?? document.body,
      onComplete: () => navigate(BRAIN_PATH),
    });
    experience.current.start();
  };

  return (
    <div
      className={`blackhole${entering ? ' blackhole--enter' : ''}${spit ? ' blackhole--spit' : ''}`}
    >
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
            <radialGradient id="bh-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#000" />
              <stop offset="58%" stopColor="#000" />
              <stop offset="72%" stopColor="#2a0d05" stopOpacity="0.9" />
              <stop offset="100%" stopColor="transparent" />
            </radialGradient>
            <linearGradient id="bh-disk" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="#8e2a0c" />
              <stop offset="28%" stopColor="#e0561a" />
              <stop offset="50%" stopColor="#ffd08a" />
              <stop offset="72%" stopColor="#c9dcff" />
              <stop offset="100%" stopColor="#5a7fb8" />
            </linearGradient>
            <radialGradient id="bh-glow" cx="50%" cy="50%" r="50%">
              <stop offset="60%" stopColor="transparent" />
              <stop offset="82%" stopColor="#ff8a3d" stopOpacity="0.35" />
              <stop offset="100%" stopColor="transparent" />
            </radialGradient>
            <filter id="bh-soft" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.5" />
            </filter>
          </defs>
          <circle cx="120" cy="120" r="116" fill="url(#bh-glow)" />
          <g className="bh-body">
            <ellipse
              className="bh-disk bh-disk--back"
              cx="120"
              cy="120"
              rx="98"
              ry="22"
              fill="none"
              stroke="url(#bh-disk)"
              strokeWidth="14"
              filter="url(#bh-soft)"
              opacity="0.75"
            />
            <ellipse
              className="bh-disk"
              cx="120"
              cy="120"
              rx="82"
              ry="16"
              fill="none"
              stroke="url(#bh-disk)"
              strokeWidth="6"
              opacity="0.95"
            />
            <g className="bh-particles">
              {PARTICLES.map((p, i) => (
                <g
                  key={i}
                  className="bh-orbit"
                  style={{
                    animationDuration: `${p.dur}s`,
                    animationDelay: `${p.delay}s`,
                  }}
                >
                  <circle
                    cx={120 + p.r}
                    cy="120"
                    r={p.size}
                    className={`bh-particle bh-particle--${p.tone}`}
                  />
                </g>
              ))}
            </g>
            <circle
              className="bh-photon"
              cx="120"
              cy="120"
              r="41"
              fill="none"
              stroke="#fff1d6"
              strokeWidth="1.4"
              opacity="0.85"
            />
            <circle cx="120" cy="120" r="44" fill="url(#bh-shadow)" />
            <circle cx="120" cy="120" r="34" fill="#000" />
          </g>
        </svg>
        <span className="blackhole__flash" aria-hidden="true" />
      </button>
      <p className="blackhole__hint muted small">{t('blackhole.hint')}</p>
      {spit && (
        <span
          className="blackhole__spit"
          aria-hidden="true"
          style={{ animationDuration: `${SPIT_MS}ms` }}
        />
      )}
    </div>
  );
}
