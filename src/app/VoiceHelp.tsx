// Stato della voce cinese del dispositivo: se manca lo dice chiaramente e spiega come installarla sul sistema in uso.
import { useTranslation } from 'react-i18next';
import { voicePlatform } from '../core/voices';
import { useVoiceStatus } from './speech';
import { VoiceCheck } from './VoiceCheck';

export function VoiceHelp({
  whenReady = false,
  withCheck = true,
}: {
  whenReady?: boolean;
  /** Falso dove la prova della voce c'è già accanto. */
  withCheck?: boolean;
}) {
  const { t } = useTranslation();
  const status = useVoiceStatus();
  if (status === 'loading' || (status === 'ready' && !whenReady)) return null;
  if (status === 'ready')
    return (
      <div className="voice-help" data-testid="voice-ready">
        <p>{t('voice.readyText')}</p>
        <VoiceCheck key="check" />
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
      {/* Alcuni telefoni hanno la voce ma non la elencano: si può provare lo stesso. */}
      <p>{t('voice.tryAnyway')}</p>
      {/* Stessa chiave nei due casi: la prova in corso resta aperta anche se scopre che la voce è muta. */}
      {withCheck && <VoiceCheck key="check" />}
      <p>{t('voice.installIntro')}</p>
      <ol>
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}
