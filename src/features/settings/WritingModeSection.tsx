// Impostazione della modalità di scrittura a mano: «tratti» o «classica», entrambe sempre disponibili.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readWritingMode, saveWritingMode } from '../../app/writingMode';
import type { WritingMode } from '../../app/writingMode';

export function WritingModeSection() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<WritingMode>(readWritingMode);
  const choose = (m: WritingMode) => {
    setMode(m);
    saveWritingMode(m);
  };
  return (
    <fieldset className="settings-row">
      <legend className="settings-row__label">{t('settings.writingMode.title')}</legend>
      {(['strokes', 'classic'] as const).map((m) => (
        <label key={m}>
          <input
            type="radio"
            name="writing-mode"
            value={m}
            checked={mode === m}
            onChange={() => choose(m)}
          />{' '}
          {t(`settings.writingMode.${m === 'strokes' ? 'tratti' : 'classica'}`)}
        </label>
      ))}
      <p className="muted small">{t('settings.writingMode.hint')}</p>
    </fieldset>
  );
}
