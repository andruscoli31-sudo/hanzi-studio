// Evoluzione del carattere nei secoli: linea del tempo orizzontale e interattiva, con la stessa scelta del carattere dell'anatomia.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Epoche della scrittura cinese, in ordine cronologico. Le date seguono la divisione usata in letteratura. */
export const ERAS = [
  { key: 'oracle', date: '≈1300 a.C.' },
  { key: 'bronze', date: '≈1000 a.C.' },
  { key: 'warring', date: '≈476 a.C.' },
  { key: 'seal', date: '≈221 a.C.' },
  { key: 'clerical', date: '≈202 a.C.' },
  { key: 'regular', date: '≈220 d.C.' },
] as const;

export function EvolutionPanel({ word }: { word: string }) {
  const { t } = useTranslation();
  const chars = useMemo(() => [...word].filter((c) => /\p{Script=Han}/u.test(c)), [word]);
  const [picked, setPicked] = useState(0);
  const [era, setEra] = useState(ERAS.length - 1);
  const trackRef = useRef<HTMLDivElement>(null);

  if (chars.length === 0) return null;
  const i = Math.min(picked, chars.length - 1);
  const current = chars[i];

  return (
    <div className="evo" data-testid="evolution">
      <div className="anatomy__boxes" role="group" aria-label={t('deepen.anatomy.boxes')}>
        {chars.map((c, k) => (
          <button
            key={`${c}-${k}`}
            type="button"
            className={`anatomy__box hanzi${k === i ? ' anatomy__box--on' : ''}`}
            lang="zh-CN"
            aria-pressed={k === i}
            onClick={() => setPicked(k)}
          >
            {c}
          </button>
        ))}
      </div>

      <div
        className="evo__track"
        ref={trackRef}
        role="list"
        aria-label={t('deepen.evolution.timeline')}
      >
        <div className="evo__line" aria-hidden="true" />
        {ERAS.map((e, k) => {
          const reached = k <= era;
          return (
            <button
              key={e.key}
              type="button"
              role="listitem"
              className={`evo__node${k === era ? ' evo__node--on' : ''}${reached ? ' evo__node--past' : ''}`}
              aria-pressed={k === era}
              onClick={(ev) => {
                setEra(k);
                ev.currentTarget.scrollIntoView({
                  behavior: 'smooth',
                  inline: 'center',
                  block: 'nearest',
                });
              }}
            >
              <span className="evo__dot" aria-hidden="true" />
              <span className="evo__date">{e.date}</span>
              <span className="evo__name">{t(`deepen.evolution.eras.${e.key}`)}</span>
            </button>
          );
        })}
      </div>

      <figure className="evo__stage" aria-live="polite">
        <span className="evo__glyph hanzi" lang="zh-CN" data-testid="evo-glyph">
          {current}
        </span>
        <figcaption>
          <strong>{t(`deepen.evolution.eras.${ERAS[era].key}`)}</strong>
          <span className="muted small"> · {ERAS[era].date}</span>
          <p className="evo__pending muted small">{t('deepen.evolution.pending')}</p>
        </figcaption>
      </figure>
    </div>
  );
}
