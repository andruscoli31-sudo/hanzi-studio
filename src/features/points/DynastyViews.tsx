// Viste delle dinastie: manifesto di oggi, scala, scheda storica. Solo aspetto: i dati arrivano dalle proprietà.
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { DYNASTIES, climb, dynastyThreshold } from '../../core/dynasties';
import type { Dynasty, DynastyId } from '../../core/dynasties';
import { tr } from '../../core/grammar';
import { DYNASTY_CARDS } from './dynastyCards';
import { DynastyEmblem, DynastyPattern } from './dynastyArt';

/** Manifesto della dinastia di adesso, con i punti e quanto manca alla prossima. */
export function DynastyPoster({ points, goal }: { points: number; goal: number }) {
  const { t, i18n } = useTranslation();
  const c = climb(points, goal);
  return (
    <section
      className={`dy dy--${c.current.id} dy-poster`}
      aria-label={t('dynasties.today')}
      data-testid="dynasty-poster"
      data-dynasty={c.current.id}
    >
      <div className="dy-poster__pattern">
        <DynastyPattern id={c.current.id} />
      </div>
      <div className="dy-poster__sun" aria-hidden="true" />
      <div className="dy-poster__head">
        <div>
          <p className="dy-poster__kick">{t('dynasties.today')}</p>
          <p className="dy-poster__points">
            <strong data-testid="dynasty-points">{points}</strong>{' '}
            {t('points.unit', { count: points })}
          </p>
        </div>
        <p className="dy-poster__name">
          <span lang="zh-Latn-pinyin">{c.current.pinyin}</span>{' '}
          {tr(DYNASTY_CARDS[c.current.id].years, i18n.language)}
        </p>
      </div>
      <DynastyEmblem id={c.current.id} className="dy-poster__emblem" />
      <div className="dy-poster__char" lang="zh-CN" key={c.current.id}>
        {c.current.char}
      </div>
      <div className="dy-poster__foot">
        <p className="dy-poster__next">
          {c.next ? (
            <>
              <span>{t('dynasties.missing', { count: c.missing })}</span>
              <span>
                <span lang="zh-CN">{c.next.char}</span>{' '}
                <span className="dy-py">{c.next.pinyin}</span>
              </span>
            </>
          ) : (
            <span>{t('dynasties.top')}</span>
          )}
        </p>
        <div className="dy-bar" aria-hidden="true">
          <i style={{ width: `${Math.round(c.fraction * 100)}%` }} />
        </div>
      </div>
    </section>
  );
}

/** La scala: dieci fasce, dalla più recente in alto. Ogni fascia apre la sua scheda. */
export function DynastyLadder({
  points,
  goal,
  collection,
  onOpen,
}: {
  points: number;
  goal: number;
  collection: Record<DynastyId, number>;
  onOpen: (id: DynastyId) => void;
}) {
  const { t, i18n } = useTranslation();
  const here = climb(points, goal).index;
  return (
    <ol className="dy-ladder" reversed>
      {[...DYNASTIES].reverse().map((d) => {
        const i = DYNASTIES.indexOf(d);
        const times = collection[d.id];
        const state = i > here ? 'ahead' : i === here ? 'here' : 'past';
        return (
          <li key={d.id}>
            <button
              type="button"
              className={`dy dy--${d.id} dy-step dy-step--${state}`}
              data-testid={`dynasty-${d.id}`}
              data-state={state}
              data-owned={times > 0}
              onClick={() => onOpen(d.id)}
            >
              <span className="dy-step__pattern">
                <DynastyPattern id={d.id} scale={0.8} />
              </span>
              <span className="dy-step__char" lang="zh-CN">
                {d.char}
              </span>
              <span className="dy-step__text">
                <strong lang="zh-Latn-pinyin">{d.pinyin}</strong>
                <small>
                  {state === 'here'
                    ? t('dynasties.here')
                    : state === 'ahead'
                      ? t('dynasties.from', { count: dynastyThreshold(d, goal) })
                      : tr(DYNASTY_CARDS[d.id].years, i18n.language)}
                </small>
              </span>
              <span
                className="dy-step__count"
                title={t('dynasties.times', { count: times })}
              >
                <span aria-hidden="true">{times ? `${times}×` : '—'}</span>
                <span className="visually-hidden">
                  {t('dynasties.times', { count: times })}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** Scheda storica: si apre dopo aver raggiunto la dinastia almeno una volta. */
export function DynastySheet({
  dynasty,
  unlocked,
  goal,
  times,
  onClose,
}: {
  dynasty: Dynasty;
  unlocked: boolean;
  goal: number;
  times: number;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const card = DYNASTY_CARDS[dynasty.id];
  const lang = i18n.language;
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dy dy--${dynasty.id} dy-sheet`}
      aria-label={`${dynasty.char} ${dynasty.pinyin}`}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <div className="dy-sheet__top">
        <div className="dy-poster__pattern">
          <DynastyPattern id={dynasty.id} />
        </div>
        <div className="dy-poster__char" lang="zh-CN">
          {dynasty.char}
        </div>
        <DynastyEmblem id={dynasty.id} className="dy-poster__emblem" />
        <button
          type="button"
          className="dy-sheet__close"
          onClick={() => ref.current?.close()}
          aria-label={t('dynasties.close')}
        >
          <X aria-hidden="true" />
        </button>
      </div>
      <div className="dy-sheet__body">
        <h2>
          <span lang="zh-Latn-pinyin">{dynasty.pinyin}</span>{' '}
          <span lang="zh-CN">{dynasty.char}朝</span>
        </h2>
        <p className="dy-sheet__years">{tr(card.years, lang)}</p>
        {unlocked ? (
          <>
            {tr(card.text, lang)
              .split('\n')
              .map((p) => (
                <p key={p}>{p}</p>
              ))}
            {card.debate && (
              <p className="dy-sheet__debate">
                <strong>{t('dynasties.debate')}</strong> {tr(card.debate, lang)}
              </p>
            )}
            <dl className="dy-sheet__terms">
              {card.terms.map((x) => (
                <div key={x.zh}>
                  <dt>
                    <span lang="zh-CN">{x.zh}</span>
                    <span className="pinyin" lang="zh-Latn-pinyin">
                      {x.pinyin}
                    </span>
                  </dt>
                  <dd>{tr(x.text, lang)}</dd>
                </div>
              ))}
            </dl>
            <p className="muted small">{tr(card.art, lang)}</p>
            <p className="muted small">
              {t('dynasties.sources')}{' '}
              {card.sources.map((s, i) => (
                <span key={s.url}>
                  {i > 0 && ', '}
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.title}
                  </a>
                </span>
              ))}
            </p>
            <p className="muted small">{t('dynasties.times', { count: times })}</p>
          </>
        ) : (
          <p>
            {t('dynasties.locked', {
              count: Math.max(1, dynastyThreshold(dynasty, goal)),
            })}
          </p>
        )}
      </div>
    </dialog>
  );
}
