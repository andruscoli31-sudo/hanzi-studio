// Impostazioni come nella vecchia app: ricerca, profili, sezioni a tendina con «Ripristina consigliato», una riga per voce con il suo controllo e il consigliato.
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
import { SETTINGS, SETTING_SECTIONS } from '../../core/settingsRegistry';
import type { SettingEntry, SettingSection } from '../../core/settingsRegistry';
import {
  FACE_FIELDS,
  FRONT_OK,
  REVIEW_PANEL_KEYS,
  SKILLS,
  isDefault,
  searchEntries,
} from '../../core/settingsValues';
import type { Face, FaceField, ProfileId, Skill } from '../../core/settingsValues';
import { formatValue, keyLabel } from '../../core/settingsFormat';

const SAFE = (k: string) => k.replace(/\./g, '_');

/** Nome del profilo nelle etichette: stesse parole della vecchia app (settings.profiles.names). */
const PROFILE_NAME: Record<ProfileId, string> = {
  consigliato: 'settings.profiles.names.recommended',
  intensivo: 'settings.profiles.names.intensive',
  rilassato: 'settings.profiles.names.relaxed',
  ripasso: 'settings.profiles.names.reviewOnly',
  custom: 'settings.profiles.custom',
};

/** Le voci di una sezione restano sempre in quest'ordine; i profili mostrano i quattro della vecchia app. */
const PROFILE_IDS: Exclude<ProfileId, 'custom'>[] = [
  'consigliato',
  'intensivo',
  'rilassato',
  'ripasso',
];

export function RegistrySettings({
  extras = {},
}: {
  extras?: Partial<Record<SettingSection, ReactNode>>;
}) {
  const { t } = useTranslation();
  const { values, profile, set, applyProfile, resetSection } = useSettingsValues();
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

      <div className="box settings-profiles" data-testid="settings-profiles">
        <b>
          {t('settings.v.profile')}:{' '}
          <span data-testid="profile-current">{t(PROFILE_NAME[profile])}</span>
        </b>
        <div className="settings-profiles__buttons">
          {PROFILE_IDS.map((p) => (
            <button
              key={p}
              type="button"
              data-testid={`profile-${p}`}
              aria-pressed={profile === p}
              className={profile === p ? 'button' : 'button button--secondary'}
              onClick={() => void applyProfile(p)}
            >
              {t(PROFILE_NAME[p])}
            </button>
          ))}
        </div>
        <small className="muted">{t(`settings.v.profiles.hint.${profile}`)}</small>
      </div>

      {SETTING_SECTIONS.map((s) => {
        // Il ripasso ha un pannello suo; le altre voci della vecchia app stanno in un gruppo chiuso.
        const review = s === 'rip';
        const entries = SETTINGS.filter(
          (e) =>
            e.s === s && visible.has(e.k) && !(review && REVIEW_PANEL_KEYS.includes(e.k)),
        );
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
        if (entries.length === 0 && !extra && !review) return null;
        return (
          <details
            key={s}
            className="box settings-section"
            data-sec={s}
            open={searching || s === 'cat' || s === 'rip'}
          >
            <SectionSummary
              id={s}
              title={t(`settings.sec.${s}`)}
              desc={t(`settings.desc.${s}`)}
            />
            <div className="settings-section__body">
              <SectionNote id={s} />
              {SETTINGS.some((e) => e.s === s) && (
                <div className="settings-section__reset">
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => void resetSection(s)}
                  >
                    {t('settings.v.resetSection')}
                  </button>
                </div>
              )}
              {review && <ReviewSettings />}
              {review && rows.length > 0 ? (
                <details className="set-idle" open={searching}>
                  <summary>{t('settings.review.idle', { count: rows.length })}</summary>
                  <p className="field__hint">{t('settings.review.idleHint')}</p>
                  {rows}
                </details>
              ) : (
                rows
              )}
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
      case 'multi':
        return (
          <div className="settings-checks">
            {(entry.o ?? []).map((o) => {
              const list = (value as string[]) ?? [];
              const on = list.includes(String(o));
              return (
                <label key={String(o)} className="settings-check">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      onChange(
                        on ? list.filter((x) => x !== String(o)) : [...list, String(o)],
                      )
                    }
                  />
                  {optionLabel(o)}
                </label>
              );
            })}
          </div>
        );
      case 'skills':
        return (
          <div className="settings-checks">
            {SKILLS.map((sk) => {
              const list = (value as Skill[]) ?? [];
              const on = list.includes(sk);
              return (
                <label key={sk} className="settings-check">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      onChange(on ? list.filter((x) => x !== sk) : [...list, sk])
                    }
                  />
                  <span>{t(`settings.v.skill.${sk}`)}</span>
                  <small className="muted">{t(`settings.v.skillDesc.${sk}`)}</small>
                </label>
              );
            })}
          </div>
        );
      case 'order': {
        const list = (value as Skill[]) ?? [];
        return (
          <ol className="settings-order">
            {list.map((sk, i) => (
              <li key={sk}>
                <span>
                  {i + 1}. {t(`settings.v.skill.${sk}`)}
                </span>
                {i > 0 && (
                  <button
                    type="button"
                    className="button button--secondary"
                    aria-label={t('settings.v.moveUp', {
                      name: t(`settings.v.skill.${sk}`),
                    })}
                    onClick={() => {
                      const next = [...list];
                      [next[i - 1], next[i]] = [next[i], next[i - 1]];
                      onChange(next);
                    }}
                  >
                    ↑
                  </button>
                )}
              </li>
            ))}
          </ol>
        );
      }
      case 'face': {
        const sk = entry.k.split('.')[1] as Skill;
        const face = value as Face;
        return (
          <div className="settings-faces">
            <div>
              <small className="muted">
                {t('settings.v.frontOf', { main: t(`settings.v.main.${sk}`) })}
              </small>
              <div className="settings-checks">
                {FRONT_OK[sk].map((f) => (
                  <FaceCheck
                    key={f}
                    field={f}
                    on={face.front.includes(f)}
                    onToggle={() => onChange(toggleFace(face, 'front', f))}
                  />
                ))}
                {FRONT_OK[sk].length === 0 && (
                  <small className="muted">{t('settings.v.nothingMore')}</small>
                )}
              </div>
            </div>
            <div>
              <small className="muted">{t('settings.v.backOf')}</small>
              <div className="settings-checks">
                {FACE_FIELDS.map((f) => (
                  <FaceCheck
                    key={f}
                    field={f}
                    on={face.back.includes(f)}
                    onToggle={() => onChange(toggleFace(face, 'back', f))}
                  />
                ))}
              </div>
            </div>
          </div>
        );
      }
      case 'key':
        return (
          <input
            id={id}
            className="input settings-key"
            readOnly
            value={keyLabel(String(value))}
            aria-label={`${label}: ${t('settings.v.pressKey')}`}
            onKeyDown={(e) => {
              if (e.key === 'Tab') return;
              e.preventDefault();
              onChange(e.key);
            }}
          />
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
      case 'flt':
        return <p className="muted">{t('settings.v.filterBarNote')}</p>;
      case 'cats':
        return <p className="muted">{t('settings.v.noCategories')}</p>;
    }
  })();

  return (
    <div className="settings-row" data-testid={`setting-${SAFE(entry.k)}`}>
      {['num', 'range', 'sel', 'voice', 'key', 'text'].includes(entry.t) ? (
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
      {changed && entry.t !== 'flt' && (
        <small className="settings-row__changed">{t('settings.v.changed')}</small>
      )}
    </div>
  );
}

function FaceCheck({
  field,
  on,
  onToggle,
}: {
  field: FaceField;
  on: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <label className="settings-check">
      <input type="checkbox" checked={on} onChange={onToggle} />
      {t(`settings.v.face.${field}`)}
    </label>
  );
}

function toggleFace(face: Face, side: 'front' | 'back', field: FaceField): Face {
  const list = face[side];
  const next = list.includes(field) ? list.filter((f) => f !== field) : [...list, field];
  return { ...face, [side]: next };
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
