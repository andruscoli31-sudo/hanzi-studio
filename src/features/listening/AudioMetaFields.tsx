// Campi dei metadati obbligatori di un audio: fonte, licenza (con testo per «altra»), parlante se richiesto.
import { useTranslation } from 'react-i18next';
import { ATTRIBUTION_LICENSES, AUDIO_LICENSES } from '../../core/audio';
import type { AudioLicense } from '../../core/audio';
import type { MetaDraft } from './metaDraft';

export function AudioMetaFields({
  value,
  onChange,
  idPrefix,
}: {
  value: MetaDraft;
  onChange: (next: MetaDraft) => void;
  idPrefix: string;
}) {
  const { t } = useTranslation();
  const needsSpeaker = !!value.license && ATTRIBUTION_LICENSES.includes(value.license);
  return (
    <div className="audio-meta">
      <div className="field">
        <label className="field__label" htmlFor={`${idPrefix}-source`}>
          {t('listening.meta.source')}
        </label>
        <input
          id={`${idPrefix}-source`}
          className="input"
          value={value.source}
          onChange={(e) => onChange({ ...value, source: e.target.value })}
        />
        <p className="field__hint">{t('listening.meta.sourceHint')}</p>
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${idPrefix}-license`}>
          {t('listening.meta.license')}
        </label>
        <select
          id={`${idPrefix}-license`}
          className="input"
          value={value.license}
          onChange={(e) =>
            onChange({ ...value, license: e.target.value as AudioLicense | '' })
          }
        >
          <option value="">{t('listening.meta.choose')}</option>
          {AUDIO_LICENSES.map((l) => (
            <option key={l} value={l}>
              {t(`listening.license.${l}`)}
            </option>
          ))}
        </select>
      </div>
      {value.license === 'other' && (
        <div className="field">
          <label className="field__label" htmlFor={`${idPrefix}-license-text`}>
            {t('listening.meta.licenseText')}
          </label>
          <input
            id={`${idPrefix}-license-text`}
            className="input"
            value={value.licenseText}
            onChange={(e) => onChange({ ...value, licenseText: e.target.value })}
          />
        </div>
      )}
      <div className="field">
        <label className="field__label" htmlFor={`${idPrefix}-speaker`}>
          {needsSpeaker
            ? t('listening.meta.speakerRequired')
            : t('listening.meta.speaker')}
        </label>
        <input
          id={`${idPrefix}-speaker`}
          className="input"
          value={value.speaker}
          onChange={(e) => onChange({ ...value, speaker: e.target.value })}
        />
      </div>
    </div>
  );
}
