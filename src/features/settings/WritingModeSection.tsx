// Impostazione della modalità di scrittura a mano: «tratti» o «classica», entrambe sempre disponibili.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readWritingMode, saveWritingMode } from '../../app/writingMode';
import type { WritingMode } from '../../app/writingMode';

export function WritingModeSection({ hints }: { hints: boolean }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<WritingMode>(readWritingMode);
  const choose = (m: WritingMode) => {
    setMode(m);
    saveWritingMode(m);
  };
  return (
    <fieldset className="settings-row">
      <legend className="settings-row__label">{t('settings.writingMode.title')}</legend>
      <div className="segmented segmented--small">
        {(['strokes', 'classic'] as const).map((m) => (
          <label key={m}>
            <input
              type="radio"
              name="writing-mode"
              value={m}
              checked={mode === m}
              onChange={() => choose(m)}
            />
            {t(`settings.writingMode.${m === 'strokes' ? 'tratti' : 'classica'}`)}
          </label>
        ))}
      </div>
      {hints && <small className="field__hint">{t('settings.writingMode.hint')}</small>}
    </fieldset>
  );
}
