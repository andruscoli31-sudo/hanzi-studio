// Lettore di una parola o di una frase senza audio importato (registrazione, o voce del dispositivo): ascolta, più lento, velocità. La voce è sempre dichiarata.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Snail, Volume2 } from 'lucide-react';
import { useData, useRepoQuery } from './DataContext';
import { speechUnlocked } from './speech';
import { sourceKey, speakWord, stopWord, useRecording } from './wordRecordings';
import { PLAYBACK_RATE, SETTING_AUDIO_RATE, clampRate } from '../core/listening';

interface Props {
  text: string;
  pinyin?: string;
  /** Parte da solo, ma solo se il browser ha già lasciato suonare la voce dopo un tocco. */
  autoPlay?: boolean;
  onPlayed?: (rate: number) => void;
}

/** Quanto rallenta il pulsante «Più lento» rispetto alla velocità scelta. */
const SLOW = 0.6;

export function SyntheticPlayer({ text, pinyin, autoPlay = false, onPlayed }: Props) {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const recording = useRecording(text, pinyin);
  const source = t(sourceKey(recording));
  const { data: saved } = useRepoQuery(
    async (r) =>
      (await r.getSetting<number>(SETTING_AUDIO_RATE)) ?? PLAYBACK_RATE.default,
    [],
  );
  const [choice, setChoice] = useState<number | null>(null);
  const rate = clampRate(choice ?? saved ?? PLAYBACK_RATE.default);
  const [playing, setPlaying] = useState(false);
  const [problem, setProblem] = useState<'blocked' | 'failed' | null>(null);
  const started = useRef(false);

  const play = (r: number) => {
    setProblem(null);
    started.current = true;
    speakWord(text, {
      pinyin,
      rate: r,
      onStart: () => {
        setPlaying(true);
        onPlayed?.(clampRate(r));
      },
      onEnd: () => setPlaying(false),
      onProblem: setProblem,
    });
  };

  // La prima volta serve un tocco; poi, letta la velocità salvata, ogni carta suona da sola.
  useEffect(() => {
    if (
      !autoPlay ||
      recording === undefined ||
      saved === undefined ||
      started.current ||
      !speechUnlocked()
    )
      return;
    play(rate);
    // Solo quando la velocità salvata e l'elenco delle registrazioni sono pronti.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, recording === undefined]);
  useEffect(() => stopWord, []);

  return (
    <div
      className="player player--voice"
      role="group"
      aria-label={source}
      data-testid="synthetic-player"
    >
      <button type="button" className="button" onClick={() => play(rate)}>
        <Volume2 aria-hidden="true" className={playing ? 'is-playing' : undefined} />{' '}
        {t('listening.player.play')}
      </button>
      <button
        type="button"
        className="button button--secondary"
        onClick={() => play(rate * SLOW)}
      >
        <Snail aria-hidden="true" /> {t('voice.slower')}
      </button>
      <label className="player__rate">
        <span>
          {t('listening.player.rate', {
            rate: rate.toLocaleString(i18n.language, { minimumFractionDigits: 1 }),
          })}
        </span>
        <input
          type="range"
          min={PLAYBACK_RATE.min}
          max={PLAYBACK_RATE.max}
          step={PLAYBACK_RATE.step}
          value={rate}
          onChange={(e) => {
            const next = clampRate(Number(e.target.value));
            setChoice(next);
            void repo.setSetting(SETTING_AUDIO_RATE, next);
          }}
        />
      </label>
      <p className="player__source muted small">{source}</p>
      {problem && (
        <p role="status" className="small">
          {t(`voice.${problem}`)}
        </p>
      )}
    </div>
  );
}
