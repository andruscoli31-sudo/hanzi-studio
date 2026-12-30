// «La leggenda»: quattro schermate illustrate. La prima volta si sceglie nome e traguardo e arriva il regalo; rivedendola, si legge soltanto.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pinyin } from '../../app/Pinyin';
import { useData, useRepoQuery } from '../../app/DataContext';
import { COINS } from '../../core/pond/coins';
import { FORM_INFO, MASCOT_NAME, cleanName, defaultLevel } from '../../core/pond/mascot';
import type { MascotForm, TargetLevel } from '../../core/pond/mascot';
import { EMPTY_LOOK } from '../../core/pond/shop';
import type { Look } from '../../core/pond/shop';
import { playUiSound } from '../../core/uiSounds';
import { Coins, CoinIcon } from './Coins';
import { LevelPicker } from './LevelPicker';
import { Mascot, MascotIcon } from './Mascot';
import { PondScene } from './PondScene';
import { useLevelName, usePond } from './usePond';

const STEPS = ['gate', 'carp', 'target', 'coins'] as const;
type Step = (typeof STEPS)[number];
const MAIN_FORMS = ['fry', 'carp', 'whiskered', 'dragon'] as const satisfies MascotForm[];
/** Quanto trascinare di lato per cambiare schermata. */
const SWIPE_PX = 48;

const LOOKS: Record<Step, Look> = {
  gate: { ...EMPTY_LOOK, decor: ['porta_drago'] },
  carp: EMPTY_LOOK,
  target: { ...EMPTY_LOOK, scene: 'notte_luna', decor: ['porta_drago'] },
  coins: { ...EMPTY_LOOK, decor: ['fior_loto', 'lanterne', 'ponte'] },
};

/** Illustrazione di ogni schermata, fatta con i disegni dello stagno. */
function Picture({ step }: { step: Step }) {
  return (
    <PondScene look={LOOKS[step]} className="legend__scene">
      <div className={`legend__cast legend__cast--${step}`} aria-hidden="true">
        {step === 'gate' && (
          <>
            <Mascot form="whiskered" />
            <svg className="legend__splash" viewBox="0 0 160 70">
              <g fill="#eafaf6" stroke="#2a1712" strokeWidth="3" strokeLinejoin="round">
                <path d="M6 64C20 60 24 40 20 22c14 10 20 22 22 34 6-14 8-30 4-46 16 12 24 30 26 46 6-12 14-22 28-28-6 12-6 22-4 32 8-12 20-18 34-20-10 10-12 18-8 26Z" />
                <circle cx="8" cy="20" r="5" />
                <circle cx="66" cy="6" r="4" />
                <circle cx="130" cy="16" r="5" />
                <circle cx="150" cy="38" r="4" />
              </g>
            </svg>
          </>
        )}
        {step === 'carp' && <Mascot form="fry" />}
        {step === 'target' && (
          <>
            <Mascot form="dragon" />
            <Mascot form="fry" />
          </>
        )}
        {step === 'coins' && (
          <>
            <Mascot form="fry" look={{ ...EMPTY_LOOK, head: 'cappello_bambu' }} />
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="legend__coin" data-i={i}>
                <CoinIcon size={34} />
              </span>
            ))}
          </>
        )}
      </div>
    </PondScene>
  );
}

export function Legend({ replay, onClose }: { replay: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { repo } = useData();
  const pond = usePond();
  const levelName = useLevelName();
  const { data: levels } = useRepoQuery((r) => r.pond.levels(), []);
  const [i, setI] = useState(0);
  const [name, setName] = useState<string>(MASCOT_NAME.default);
  const [chosen, setChosen] = useState<TargetLevel | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const from = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    dialog.current?.showModal?.();
    title.current?.focus();
  }, []);
  const go = (n: number) => {
    if (n < 0 || n >= STEPS.length) return;
    setI(n);
    dialog.current?.scrollTo?.({ top: 0 });
    title.current?.focus();
  };

  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  const level = chosen ?? (levels ? defaultLevel(levels) : null);
  const shownName = replay
    ? (pond?.current.name ?? MASCOT_NAME.default)
    : (cleanName(name) ?? MASCOT_NAME.default);

  /** Fine o salto: nasce la carpa con ciò che si è scelto finora, e arriva il regalo. */
  const finish = async () => {
    if (replay) return onClose();
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const options = levels ?? (await repo.pond.levels());
      await repo.pond.activate({
        name: shownName,
        level: chosen ?? defaultLevel(options),
      });
      playUiSound('correct');
      onClose();
    } catch {
      setError(true);
      setBusy(false);
    }
  };

  const extra: Record<Step, ReactNode> = {
    gate: null,
    carp: (
      <>
        {!replay && (
          <label className="field legend__name">
            <span>{t('pond.legend.carp.name')}</span>
            <input
              className="input"
              value={name}
              maxLength={MASCOT_NAME.max}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <ol className="legend__forms">
          {MAIN_FORMS.map((form) => (
            <li key={form}>
              <span className="legend__form-art">
                <MascotIcon form={form} />
              </span>
              <span lang="zh-CN" className="hanzi">
                {FORM_INFO[form].zh}
              </span>
              <Pinyin text={FORM_INFO[form].pinyin} />
              <span>{t(`pond.form.${form}`)}</span>
            </li>
          ))}
        </ol>
      </>
    ),
    target: replay ? (
      pond && (
        <p className="legend__chosen">
          {t('pond.legend.target.chosen', { level: levelName(pond.current.level) })}
        </p>
      )
    ) : levels ? (
      <LevelPicker options={levels} value={level} onChange={setChosen} />
    ) : (
      <p>{t('common.loading')}</p>
    ),
    coins: replay ? null : (
      <p className="legend__gift">
        <span>{t('pond.legend.coins.gift')}</span>
        <Coins value={COINS.welcome} plus size={28} />
      </p>
    ),
  };

  return (
    <dialog
      ref={dialog}
      className="legend"
      aria-labelledby="legend-title"
      data-testid="legend"
      onCancel={(e) => {
        e.preventDefault();
        void finish();
      }}
      onPointerDown={(e) => {
        const field = (e.target as Element).closest('input, button, label');
        from.current = field ? null : { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        if (!from.current) return;
        const dx = e.clientX - from.current.x;
        const dy = e.clientY - from.current.y;
        from.current = null;
        if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > 1.5 * Math.abs(dy))
          go(dx < 0 ? i + 1 : i - 1);
      }}
    >
      <div className="legend__top">
        <Picture step={step} />
        <button
          type="button"
          className="legend__skip"
          disabled={busy}
          onClick={() => void finish()}
        >
          {t(replay ? 'pond.legend.close' : 'pond.legend.skip')}
        </button>
      </div>
      <div className="legend__body">
        <p className="visually-hidden" role="status">
          {t('pond.legend.step', { n: i + 1, total: STEPS.length })}
        </p>
        {step === 'gate' && (
          <p className="legend__zh">
            <span lang="zh-CN" className="hanzi">
              鲤鱼跳龙门
            </span>
            <Pinyin text="lǐyú tiào lóngmén" />
          </p>
        )}
        <h2 id="legend-title" ref={title} tabIndex={-1}>
          {t(`pond.legend.${step}.title`)}
        </h2>
        <p>{t(`pond.legend.${step}.text`, { name: shownName })}</p>
        {extra[step]}
        {step === 'target' && (
          <p className="muted small">{t('pond.legend.target.after')}</p>
        )}
        {error && (
          <p role="alert" className="field__error">
            {t('pond.legend.error')}
          </p>
        )}
      </div>
      <div className="legend__nav">
        <div className="legend__dots" aria-hidden="true">
          {STEPS.map((s, n) => (
            <span key={s} data-on={n === i} />
          ))}
        </div>
        {i > 0 && (
          <button
            type="button"
            className="button button--secondary"
            disabled={busy}
            onClick={() => go(i - 1)}
          >
            {t('pond.legend.prev')}
          </button>
        )}
        <button
          type="button"
          className="button legend__next"
          disabled={busy}
          onClick={() => (last ? void finish() : go(i + 1))}
        >
          {t(
            last
              ? replay
                ? 'pond.legend.done'
                : 'pond.legend.finish'
              : 'pond.legend.next',
          )}
        </button>
      </div>
    </dialog>
  );
}
