// Sceglie il pad di scrittura in base alla modalità in Impostazioni: «tratti» (hanzi-writer) o «classica».
import { useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import { readWritingMode, WRITING_MODE_EVENT } from '../../app/writingMode';
import type { WritingMode } from '../../app/writingMode';
import { ClassicWritingPad } from './ClassicWritingPad';
import { WritingPad } from './WritingPad';

type Props = ComponentProps<typeof WritingPad>;

export function WritingArea(props: Props) {
  const [mode, setMode] = useState<WritingMode>(readWritingMode);
  useEffect(() => {
    const sync = () => setMode(readWritingMode());
    window.addEventListener(WRITING_MODE_EVENT, sync);
    return () => window.removeEventListener(WRITING_MODE_EVENT, sync);
  }, []);
  return mode === 'classic' ? (
    <ClassicWritingPad {...props} />
  ) : (
    <WritingPad {...props} />
  );
}
