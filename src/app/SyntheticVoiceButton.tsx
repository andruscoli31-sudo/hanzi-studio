// Pulsante «Ascolta» con voce sintetica: scritto chiaramente come voce del dispositivo, non come registrazione.
import { useTranslation } from 'react-i18next';
import { Volume2 } from 'lucide-react';
import { canSpeak, speakSynthetic } from './speech';

export function SyntheticVoiceButton({ text }: { text: string }) {
  const { t } = useTranslation();
  if (!canSpeak()) return null;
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
