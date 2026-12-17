// Lettore di un file audio locale: riproduci e pausa, ripeti dall'inizio, ripetizione continua, velocità da 0,7 a 1,2.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pause, Play, Repeat, RotateCcw } from 'lucide-react';
import { useData, useRepoQuery } from './DataContext';
import { PLAYBACK_RATE, SETTING_AUDIO_RATE, clampRate } from '../core/listening';

interface Props {
  blob: Blob;
  label: string;
  /** Prova a partire da solo (il browser può impedirlo: resta il pulsante). */
  autoPlay?: boolean;
  /** Avvisa a ogni ascolto, con la velocità usata. */
  onPlayed?: (rate: number) => void;
}

export function AudioPlayer({ blob, label, autoPlay = false, onPlayed }: Props) {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const { data: savedRate } = useRepoQuery(
    async (r) =>
      (await r.getSetting<number>(SETTING_AUDIO_RATE)) ?? PLAYBACK_RATE.default,
    [],
  );
  const [rateChoice, setRateChoice] = useState<number | null>(null);
  const rate = clampRate(rateChoice ?? savedRate ?? PLAYBACK_RATE.default);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [problem, setProblem] = useState('');
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = rate;
  }, [rate]);

  const play = async (fromStart: boolean) => {
    const el = audio.current;
    if (!el) return;
    setProblem('');
    if (fromStart) el.currentTime = 0;
    el.playbackRate = rate;
    try {
      await el.play();
      onPlayed?.(rate);
    } catch {
      setProblem(t('listening.player.blocked'));
    }
  };

  useEffect(() => {
    if (!autoPlay || !audio.current) return;
    audio.current.playbackRate = rate;
    audio.current.play().then(
      () => onPlayed?.(rate),
      () => undefined,
    );
    // Solo al primo caricamento del file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  const fmt = (n: number) =>
    n.toLocaleString(i18n.language, { minimumFractionDigits: 1 });

  return (
    <div
      className="player"
      role="group"
      aria-label={t('listening.player.label', { name: label })}
    >
      <audio
        ref={audio}
        src={url}
        preload="auto"
        loop={loop}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        data-testid="player-audio"
      />
      <button
        type="button"
        className="button"
        onClick={() => (playing ? audio.current?.pause() : void play(false))}
      >
        {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{' '}
        {playing ? t('listening.player.pause') : t('listening.player.play')}
      </button>
      <button
        type="button"
        className="button button--secondary"
        onClick={() => void play(true)}
      >
        <RotateCcw aria-hidden="true" /> {t('listening.player.again')}
      </button>
      <label className="player__loop">
        <input
          type="checkbox"
          checked={loop}
          onChange={(e) => setLoop(e.target.checked)}
        />{' '}
        <Repeat aria-hidden="true" size={16} /> {t('listening.player.loop')}
      </label>
      <label className="player__rate">
        <span>{t('listening.player.rate', { rate: fmt(rate) })}</span>
        <input
          type="range"
          min={PLAYBACK_RATE.min}
          max={PLAYBACK_RATE.max}
          step={PLAYBACK_RATE.step}
          value={rate}
          onChange={(e) => {
            const next = clampRate(Number(e.target.value));
            setRateChoice(next);
            void repo.setSetting(SETTING_AUDIO_RATE, next);
          }}
        />
      </label>
      {problem && (
        <p role="status" className="muted small">
          {problem}
        </p>
      )}
    </div>
  );
}
