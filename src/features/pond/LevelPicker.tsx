// Scelta del traguardo: i livelli HSK con le parole che mancano; quelli con troppo poche non si possono scegliere.
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { LevelOption, TargetLevel } from '../../core/pond/mascot';
import { useLevelName } from './usePond';

export function LevelPicker({
  options,
  value,
  current,
  onChange,
}: {
  options: LevelOption[];
  value: TargetLevel | null;
  /** Il traguardo di adesso, segnato come tale. */
  current?: TargetLevel;
  onChange: (level: TargetLevel) => void;
}) {
  const { t } = useTranslation();
  const levelName = useLevelName();
  const name = useId();
  return (
    <fieldset className="levels">
      <legend className="visually-hidden">{t('pond.levels.label')}</legend>
      {options.map((o) => (
        <label key={o.level} data-off={!o.allowed}>
          <input
            type="radio"
            name={name}
            checked={value === o.level}
            disabled={!o.allowed}
            onChange={() => onChange(o.level)}
          />
          <b>{levelName(o.level)}</b>
          <span>
            {o.level === current
              ? t('pond.levels.now')
              : o.allowed
                ? t('pond.levels.words', { count: o.words })
                : t('pond.levels.few')}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
