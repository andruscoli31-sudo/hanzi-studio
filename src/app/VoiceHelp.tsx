// Stato della voce cinese del dispositivo: se manca lo dice chiaramente e spiega come installarla sul sistema in uso.
import { useTranslation } from 'react-i18next';
import { voicePlatform } from '../core/voices';
import { useVoiceStatus } from './speech';
import { SyntheticVoiceButton } from './SyntheticVoiceButton';

export function VoiceHelp({ whenReady = false }: { whenReady?: boolean }) {
  const { t } = useTranslation();
  const status = useVoiceStatus();
  if (status === 'loading' || (status === 'ready' && !whenReady)) return null;
  if (status === 'ready')
    return (
      <div className="voice-help" data-testid="voice-ready">
        <p>{t('voice.readyText')}</p>
        <SyntheticVoiceButton text="你好，我们开始吧。" />
      </div>
    );
  const steps = t(
    `voice.install.${voicePlatform(navigator.userAgent, navigator.maxTouchPoints)}`,
    { returnObjects: true },
  ) as string[];
  return (
    <div className="voice-help voice-help--missing" data-testid="voice-missing">
      <p>
        <strong>{t('voice.missingTitle')}</strong> {t('voice.missingText')}
      </p>
      <ol>
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}
