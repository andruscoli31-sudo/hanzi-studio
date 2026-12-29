// Prova guidata della voce: la fa partire, chiede se si è sentita e, se no, passa a un altro modo di chiederla.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Volume2 } from 'lucide-react';
import type { SpeechMethod } from '../core/voices';
import {
  canSpeak,
  devicePlatform,
  methodsHere,
  rememberMethod,
  speakSynthetic,
  stopSpeaking,
  voiceReport,
} from './speech';

const SAMPLE = '你好，我们开始吧。';

type Step =
  | { kind: 'idle' }
  | { kind: 'ask'; index: number; started: boolean }
  | { kind: 'heard' }
  | { kind: 'none' };

export function VoiceCheck() {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  // L'elenco dei modi resta fermo durante la prova, anche se intanto arrivano altre voci.
  const [methods, setMethods] = useState<SpeechMethod[]>([]);
  const [copied, setCopied] = useState(false);
  if (!canSpeak()) return <p role="status">{t('voice.check.unsupported')}</p>;

  const tryMethod = (list: SpeechMethod[], index: number) => {
    if (index >= list.length) {
      stopSpeaking();
      return setStep({ kind: 'none' });
    }
    setStep({ kind: 'ask', index, started: false });
    speakSynthetic(SAMPLE, {
      only: list[index],
      onStart: () => setStep({ kind: 'ask', index, started: true }),
      // Non è partita: si passa da soli al modo dopo.
      onProblem: () => tryMethod(list, index + 1),
    });
  };
  const begin = () => {
    const list = methodsHere();
    setMethods(list);
    tryMethod(list, 0);
  };

  const tips = t(`voice.check.tips.${devicePlatform()}`, {
    returnObjects: true,
  }) as string[];
  return (
    <div className="voice-check" data-testid="voice-check">
      {(step.kind === 'idle' || step.kind === 'heard') && (
        <button type="button" className="button button--secondary" onClick={begin}>
          <Volume2 aria-hidden="true" size={18} /> {t('voice.check.start')}
        </button>
      )}
      <div role="status">
        {step.kind === 'ask' && (
          <>
            <p>
              <strong>{t('voice.check.ask')}</strong> <span lang="zh-CN">{SAMPLE}</span>{' '}
              <span className="muted small">
                {t('voice.check.attempt', { n: step.index + 1, total: methods.length })}
              </span>
            </p>
            <div className="toolbar">
              <button
                type="button"
                className="button"
                onClick={() => {
                  rememberMethod(methods[step.index]);
                  setStep({ kind: 'heard' });
                }}
              >
                {t('voice.check.yes')}
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => tryMethod(methods, step.index + 1)}
              >
                {t('voice.check.no')}
              </button>
            </div>
          </>
        )}
        {step.kind === 'heard' && <p>{t('voice.check.heard')}</p>}
        {step.kind === 'none' && (
          <>
            <p>
              <strong>{t('voice.check.none')}</strong>
            </p>
            <ol>
              {tips.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
            <div className="toolbar">
              <button type="button" className="button" onClick={begin}>
                {t('voice.check.again')}
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() =>
                  void navigator.clipboard.writeText(voiceReport()).then(
                    () => setCopied(true),
                    () => undefined,
                  )
                }
              >
                <Copy aria-hidden="true" size={18} />{' '}
                {t(copied ? 'voice.check.copied' : 'voice.check.copy')}
              </button>
            </div>
            <details>
              <summary>{t('voice.check.details')}</summary>
              <pre className="voice-check__report">{voiceReport()}</pre>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
