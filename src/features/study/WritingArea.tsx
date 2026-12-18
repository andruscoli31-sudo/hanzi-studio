// Sceglie il pad di scrittura in base alla modalità in Impostazioni: «tratti» (hanzi-writer) o «classica».
import { useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import {
  readWritingMode,
  saveWritingMode,
  WRITING_MODE_EVENT,
} from '../../app/writingMode';
import type { WritingMode } from '../../app/writingMode';
import { ClassicWritingPad } from './ClassicWritingPad';
import { WritingPad } from './WritingPad';

type Props = ComponentProps<typeof WritingPad>;

export function WritingArea(props: Props) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<WritingMode>(readWritingMode);
  useEffect(() => {
    const sync = () => setMode(readWritingMode());
    window.addEventListener(WRITING_MODE_EVENT, sync);
    return () => window.removeEventListener(WRITING_MODE_EVENT, sync);
  }, []);
  const classic = mode === 'classic';
  const toggle = () => {
    const next: WritingMode = classic ? 'strokes' : 'classic';
    setMode(next);
    saveWritingMode(next);
  };
  return (
    <div className="writing-area">
      <div className="writing-area__switch">
        <span className="muted small">{t('writing.modeSwitch.label')}</span>
        <button
          type="button"
          role="switch"
          aria-checked={classic}
          className={`writing-switch${classic ? ' writing-switch--on' : ''}`}
          onClick={toggle}
        >
          <span className="writing-switch__knob" aria-hidden="true" />
          <span>
            {classic ? t('writing.modeSwitch.classic') : t('writing.modeSwitch.strokes')}
          </span>
        </button>
      </div>
      {classic ? <ClassicWritingPad {...props} /> : <WritingPad {...props} />}
    </div>
  );
}
