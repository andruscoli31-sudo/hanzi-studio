// Pulsante «Ascolta» con voce sintetica: scritto chiaramente come voce del dispositivo, non come registrazione.
import { useTranslation } from 'react-i18next';
import { Volume2 } from 'lucide-react';
import { canSpeak, speakSynthetic } from './speech';

/** Solo l'emoji 🔊 sulla carta (variante «icon»); altrove il pulsante con testo. */
export function SyntheticVoiceButton({
  text,
  variant = 'text',
}: {
  text: string;
  variant?: 'text' | 'icon';
}) {
  const { t } = useTranslation();
  if (!canSpeak()) return null;
  if (variant === 'icon') {
    return (
      <button
        type="button"
        className="speaker-button"
        aria-label={`${t('voice.listen')} (${t('voice.disclaimer')})`}
        title={t('voice.listen')}
        onClick={() => speakSynthetic(text)}
      >
        <span aria-hidden="true">🔊</span>
      </button>
    );
  }
  return (
    <span className="synthetic-voice">
      <button
        type="button"
        className="button button--secondary"
        onClick={() => speakSynthetic(text)}
      >
        <Volume2 aria-hidden="true" size={18} /> {t('voice.listen')}
      </button>
      <span className="muted small">{t('voice.disclaimer')}</span>
    </span>
  );
}
