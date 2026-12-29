// Pulsante «Ascolta» con voce sintetica: scritto chiaramente come voce del dispositivo, non come registrazione.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Volume2 } from 'lucide-react';
import { canSpeak, speakSynthetic, speechUnlocked, stopSpeaking } from './speech';

/** Solo l'emoji 🔊 sulla carta (variante «icon»); altrove il pulsante con testo. */
export function SyntheticVoiceButton({
  text,
  variant = 'text',
  autoPlay = false,
}: {
  text: string;
  variant?: 'text' | 'icon';
  /** Legge da sola appena compare, se il browser lo permette. */
  autoPlay?: boolean;
}) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<'blocked' | 'failed' | null>(null);
  const spoke = useRef(false);
  const play = () => {
    setProblem(null);
    spoke.current = true;
    speakSynthetic(text, { onProblem: setProblem });
  };
  useEffect(() => {
    if (!autoPlay || !speechUnlocked()) return;
    let alive = true;
    // Subito dopo il disegno: un componente montato due volte di fila parla una volta sola.
    queueMicrotask(() => {
      if (!alive) return;
      spoke.current = true;
      speakSynthetic(text, { onProblem: setProblem });
    });
    return () => {
      alive = false;
    };
  }, [autoPlay, text]);
  useEffect(
    () => () => {
      if (spoke.current) stopSpeaking();
    },
    [],
  );
  const warning = problem && (
    <span role="status" className="voice-problem small">
      {t(`voice.${problem}`)}
    </span>
  );
  if (!canSpeak()) return null;
  if (variant === 'icon') {
    return (
      <>
        <button
          type="button"
          className="speaker-button"
          aria-label={`${t('voice.listen')} (${t('voice.disclaimer')})`}
          title={t('voice.listen')}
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
        <Volume2 aria-hidden="true" size={18} /> {t('voice.listen')}
      </button>
      <span className="muted small">{t('voice.disclaimer')}</span>
      {warning}
    </span>
  );
}
