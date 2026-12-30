// La mascotte che risponde al tocco: salta e dice qualcosa. Si usa nello stagno.
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { playUiSound } from '../../core/uiSounds';
import type { MascotForm } from '../../core/pond/mascot';
import type { Look } from '../../core/pond/shop';
import { Mascot } from './Mascot';
import { jump } from './speech';
import type { Speech } from './speech';
import { SpeechBubble } from './SpeechBubble';

export function LiveMascot({
  name,
  form,
  look,
  scale,
  speech,
  wander = true,
}: {
  name: string;
  form: MascotForm;
  look: Look;
  scale: number;
  speech: Speech;
  /** Nuota avanti e indietro; ferma al suo posto quando si provano gli oggetti. */
  wander?: boolean;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const { phrase, n, speak } = speech;
  useEffect(() => {
    if (n > 0) jump(ref.current);
  }, [n]);

  return (
    <div className="live-mascot" data-wander={wander} data-talking={!!phrase}>
      <div className="live-mascot__path">
        <button
          type="button"
          className="live-mascot__touch"
          aria-label={t('pond.greet', { name })}
          onClick={() => {
            playUiSound('pair');
            speak('tap');
          }}
        >
          <Mascot ref={ref} form={form} look={look} scale={scale} />
        </button>
      </div>
      <div className="live-mascot__says" role="status">
        {phrase && <SpeechBubble phrase={phrase} />}
      </div>
    </div>
  );
}
