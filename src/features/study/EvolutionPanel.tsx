// Evoluzione del carattere nei secoli: linea del tempo orizzontale e interattiva, con la stessa scelta del carattere dell'anatomia.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import sources from '../../data/evolution-sources.json';

/** Fasi della fonte attiva. Una fonte alla volta: le date non si mescolano tra fonti diverse. */
const SOURCE = sources.sources[0];
const ERAS = SOURCE.eras;

export function EvolutionPanel({ word }: { word: string }) {
  const { t } = useTranslation();
  const chars = useMemo(() => [...word].filter((c) => /\p{Script=Han}/u.test(c)), [word]);
  const [picked, setPicked] = useState(0);
  const [era, setEra] = useState(ERAS.length - 1);
  const trackRef = useRef<HTMLDivElement>(null);

  // Niente sezione se la fonte non ha forme: nessuna schermata vuota.
  if (!SOURCE.forms || chars.length === 0) return null;
  const i = Math.min(picked, chars.length - 1);
  const current = chars[i];

  return (
    <div className="evo" data-testid="evolution">
      <h2 className="deepen__h">{t('deepen.evolution.title')}</h2>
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
              <span className="evo__name">{e.label}</span>
            </button>
          );
        })}
      </div>

      <figure className="evo__stage" aria-live="polite">
        <span className="evo__glyph hanzi" lang="zh-CN" data-testid="evo-glyph">
          {current}
        </span>
        <figcaption>
          <strong>{ERAS[era].label}</strong>
          <span className="muted small"> · {ERAS[era].date}</span>
          <span className="evo__source muted small">
            {t('deepen.evolution.source', { name: SOURCE.name })}
          </span>
        </figcaption>
      </figure>
    </div>
  );
}
