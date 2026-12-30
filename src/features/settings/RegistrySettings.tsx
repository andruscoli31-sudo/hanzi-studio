// Impostazioni: ricerca, sezioni a tendina con «Ripristina consigliato», una riga per voce con il suo controllo e il consigliato.
import { SectionNote, SectionSummary } from './SectionSummary';
import { ReviewSettings } from './ReviewSettings';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettingsValues } from '../../app/useSettingsValues';
import { setPreferredVoice, rememberMethod, useVoiceStatus } from '../../app/speech';
import { RecordingTrial } from '../../app/RecordingTrial';
import { VoiceCheck } from '../../app/VoiceCheck';
import { VoiceHelp } from '../../app/VoiceHelp';
import { mandarinVoices } from '../../core/voices';
import { pondReady } from '../../core/pond/switch';
import { SETTINGS, SETTING_SECTIONS } from '../../core/settingsRegistry';
import type { SettingEntry, SettingSection } from '../../core/settingsRegistry';
import { isDefault, searchEntries } from '../../core/settingsValues';
import { formatValue } from '../../core/settingsFormat';

const SAFE = (k: string) => k.replace(/\./g, '_');

export function RegistrySettings({
  extras = {},
}: {
  extras?: Partial<Record<SettingSection, ReactNode>>;
}) {
  const { t } = useTranslation();
  const { values, set, resetSection } = useSettingsValues();
  const [query, setQuery] = useState('');

  const label = (e: SettingEntry) => t(`settings.reg.${SAFE(e.k)}.l`);
  const help = (e: SettingEntry) => t(`settings.reg.${SAFE(e.k)}.h`);
  const matches = searchEntries(query, label, help);
  const visible = new Set(matches.map((e) => e.k));
  const searching = query.trim().length > 0;

  if (!values) return <p>{t('settings.v.loading')}</p>;

  const optionLabel = (e: SettingEntry) => (o: string | number) =>
    t(`settings.opt.${SAFE(e.k)}.${o}`);
  const shown = (e: SettingEntry) =>
    formatValue(e, values[e.k], optionLabel(e), t('settings.v.yes'), t('settings.v.no'));

  return (
    <div className="settings-registry">
      <input
        className="input"
        type="search"
        value={query}
        placeholder={t('settings.v.search')}
        aria-label={t('settings.v.search')}
        onChange={(e) => setQuery(e.target.value)}
      />

      {SETTING_SECTIONS.map((s) => {
        // Il ripasso ha un pannello suo, sempre intero; le altre sezioni hanno una riga per voce.
        const review = s === 'rip';
        const found = SETTINGS.filter(
          (e) =>
            e.s === s && visible.has(e.k) && (pondReady() || !e.k.startsWith('mascot')),
        );
        const entries = review ? [] : found;
        const extra = extras[s];
        const rows = entries.map((e) => (
          <SettingRow
            key={e.k}
            entry={e}
            value={values[e.k]}
            label={label(e)}
            help={help(e)}
            consigliato={formatValue(
              e,
              e.def,
              optionLabel(e),
              t('settings.v.yes'),
              t('settings.v.no'),
            )}
            changed={!isDefault(e, values[e.k])}
            onChange={(v) => void set(e.k, v)}
            optionLabel={optionLabel(e)}
            shown={shown(e)}
          />
        ));
        if (searching ? found.length === 0 : entries.length === 0 && !extra && !review)
          return null;
        return (
          <details
            key={s}
            className="box settings-section"
            data-sec={s}
            open={searching || review}
          >
            <SectionSummary
              id={s}
              title={t(`settings.sec.${s}`)}
              desc={t(`settings.desc.${s}`)}
            />
            <div className="settings-section__body">
              <SectionNote id={s} />
              <div className="settings-section__reset">
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => void resetSection(s)}
                >
                  {t('settings.v.resetSection')}
                </button>
              </div>
              {review && <ReviewSettings />}
              {rows}
              {extra}
            </div>
          </details>
        );
      })}
      {searching && matches.length === 0 && (
        <p className="muted">{t('settings.v.noResults')}</p>
      )}
    </div>
  );
}

function SettingRow({
  entry,
  value,
  label,
  help,
  consigliato,
  changed,
  onChange,
  optionLabel,
  shown,
}: {
  entry: SettingEntry;
  value: unknown;
  label: string;
  help: string;
  consigliato: string;
  changed: boolean;
  onChange: (v: unknown) => void;
  optionLabel: (o: string | number) => string;
  shown: string;
}) {
  const { t } = useTranslation();
  const id = `set-${SAFE(entry.k)}`;
  const control = (() => {
    switch (entry.t) {
      case 'bool':
        return (
          <label className="settings-check">
            <input
              type="checkbox"
              aria-label={label}
              checked={!!value}
              onChange={(e) => onChange(e.target.checked)}
            />
            {t('settings.v.active')}
          </label>
        );
      case 'num':
        return (
          <input
            id={id}
            className="input"
            type="number"
            inputMode="numeric"
            min={entry.min}
            max={entry.max}
            value={String(value)}
            onChange={(e) => onChange(e.target.value)}
          />
        );
      case 'range':
        return (
          <div className="settings-range">
            <input
              id={id}
              type="range"
              min={entry.min}
              max={entry.max}
              step={entry.step}
              value={Number(value)}
              aria-valuetext={shown}
              onChange={(e) => onChange(e.target.value)}
            />
            <output htmlFor={id}>{shown}</output>
          </div>
        );
      case 'sel':
        return (
          <select
            id={id}
            className="input"
            value={String(value)}
            onChange={(e) => onChange(e.target.value)}
          >
            {(entry.o ?? []).map((o) => (
              <option key={String(o)} value={String(o)}>
                {optionLabel(o)}
              </option>
            ))}
          </select>
        );
      case 'text':
        return (
          <textarea
            id={id}
            className="input"
            rows={8}
            defaultValue={String(value)}
            onBlur={(e) =>
              onChange(
                e.target.value.trim() === t('drafts.defaultPrompt').trim()
                  ? ''
                  : e.target.value,
              )
            }
          />
        );
      case 'voice':
        return <VoiceControl value={String(value)} onChange={onChange} />;
    }
  })();

  return (
    <div className="settings-row" data-testid={`setting-${SAFE(entry.k)}`}>
      {entry.t !== 'bool' ? (
        <label htmlFor={id} className="settings-row__label">
          {label}
        </label>
      ) : (
        <b className="settings-row__label">{label}</b>
      )}
      {control}
      <small className="field__hint">
        {help}
        {consigliato && ` ${t('settings.v.recommended', { value: consigliato })}`}
      </small>
      {changed && (
        <small className="settings-row__changed">{t('settings.v.changed')}</small>
      )}
    </div>
  );
}

function VoiceControl({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: unknown) => void;
}) {
  const { t } = useTranslation();
  // Le voci possono arrivare dopo: lo stato fa ridisegnare l'elenco quando ci sono.
  const ready = useVoiceStatus() === 'ready';
  const voices = ready ? mandarinVoices(window.speechSynthesis.getVoices()) : [];
  return (
    <div className="settings-voice">
      <select
        className="input"
        value={value}
        onChange={(e) => {
          setPreferredVoice(e.target.value);
          // Una scelta nuova vale più del modo trovato prima.
          rememberMethod(null);
          onChange(e.target.value);
        }}
        aria-label={t('settings.v.voiceLabel')}
      >
        <option value="">{t('settings.v.automatic')}</option>
        {voices.map((v) => (
          <option key={v.name} value={v.name}>
            {v.name} ({v.lang})
          </option>
        ))}
      </select>
      <VoiceHelp withCheck={false} />
      <VoiceCheck />
      <RecordingTrial />
    </div>
  );
}
