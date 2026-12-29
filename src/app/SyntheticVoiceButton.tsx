// Pulsante «Ascolta»: registrazione vera se la parola ce l'ha, altrimenti voce del dispositivo, dichiarata come sintetica.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Volume2 } from 'lucide-react';
import { canSpeak, speechUnlocked } from './speech';
import { sourceKey, speakWord, stopWord, useRecording } from './wordRecordings';

/** Solo l'emoji 🔊 sulla carta (variante «icon»); altrove il pulsante con testo. */
export function SyntheticVoiceButton({
  text,
  pinyin,
  variant = 'text',
  autoPlay = false,
}: {
  text: string;
  /** Serve ai caratteri con più letture, per scegliere quella giusta. */
  pinyin?: string;
  variant?: 'text' | 'icon';
  /** Legge da sola appena compare, se il browser lo permette. */
  autoPlay?: boolean;
}) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<'blocked' | 'failed' | null>(null);
  const spoke = useRef(false);
  const recorded = useRecording(text, pinyin);
  const source = t(sourceKey(recorded));
  const play = () => {
    setProblem(null);
    spoke.current = true;
    speakWord(text, { pinyin, onProblem: setProblem });
  };
  useEffect(() => {
    // Prima si sa se c'è la registrazione, poi si parla.
    if (!autoPlay || recorded === undefined || !speechUnlocked()) return;
    let alive = true;
    // Subito dopo il disegno: un componente montato due volte di fila parla una volta sola.
    queueMicrotask(() => {
      if (!alive) return;
      spoke.current = true;
      speakWord(text, { pinyin, onProblem: setProblem });
    });
    return () => {
      alive = false;
    };
  }, [autoPlay, text, pinyin, recorded]);
  useEffect(
    () => () => {
      if (spoke.current) stopWord();
    },
    [],
  );
  const warning = problem && (
    <span role="status" className="voice-problem small">
      {t(`voice.${problem}`)}
    </span>
  );
  if (!canSpeak() && !recorded) return null;
  if (variant === 'icon') {
    return (
      <>
        <button
          type="button"
          className="speaker-button"
          aria-label={recorded ? source : `${t('voice.listen')} (${source})`}
          title={recorded ? source : t('voice.listen')}
          onClick={play}
        >
          <span aria-hidden="true">🔊</span>
        </button>
        {warning}
      </>
    );
  }
  return (
    <span className="synthetic-voice">
      <button type="button" className="button button--secondary" onClick={play}>
        <Volume2 aria-hidden="true" size={18} />{' '}
        {t(recorded ? 'listening.player.play' : 'voice.listen')}
      </button>
      <span className="muted small">{source}</span>
      {warning}
    </span>
  );
}
