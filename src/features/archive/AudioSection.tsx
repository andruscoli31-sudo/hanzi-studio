// Audio del lemma: lettore dell'audio importato, elenco con fonte e licenza, nuova importazione; senza audio, voce sintetica dichiarata.
import { ZhNote } from '../../app/ZhNote';
import { useState } from 'react';
import { SyntheticVoiceButton } from '../../app/SyntheticVoiceButton';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { AudioPlayer } from '../../app/AudioPlayer';
import { formatBytes } from '../../app/download';
import {
  AUDIO_ACCEPT,
  audioMimeType,
  hasAudioMeta,
  validateAudioFile,
  validateAudioMeta,
  wordAudio,
} from '../../core/audio';
import type { AudioMeta } from '../../core/audio';
import type { MediaAsset } from '../../core/model';
import { AudioQuotaError } from '../../data/repository';
import { AudioMetaFields } from '../listening/AudioMetaFields';
import { EMPTY_META, draftToMeta } from '../listening/metaDraft';
import type { MetaDraft } from '../listening/metaDraft';

function ListenButton({ lemmaId, text }: { lemmaId: string; text?: string }) {
  const { t } = useTranslation();
  const { data: audio } = useRepoQuery((r) => r.listAudio(lemmaId), [lemmaId]);
  if (!audio) return null;
  const asset = wordAudio(audio);
  if (!asset) {
    return (
      <>
        <p className="muted" data-testid="no-audio">
          {t('listening.noAudio')}{' '}
          <Link to="/allenamento/ascolto">{t('listening.importLink')}</Link>
        </p>
        {text && <SyntheticVoiceButton text={text} />}
      </>
    );
  }
  return <AudioPlayer blob={asset.blob} label={asset.name} />;
}

/** Riga dei metadati di un audio, con l'avviso se mancano. */
export function AudioMetaLine({ asset }: { asset: MediaAsset }) {
  const { t } = useTranslation();
  if (asset.needsMetadata || !hasAudioMeta(asset)) {
    return <span className="badge badge--warning">{t('listening.missingMeta')}</span>;
  }
  return (
    <span className="muted small">
      {t('listening.metaLine', {
        source: asset.source,
        license:
          asset.license === 'other'
            ? asset.licenseText
            : t(`listening.license.${asset.license}`),
      })}
      {asset.speaker
        ? ` · ${t('listening.speakerLine', { speaker: asset.speaker })}`
        : ''}
    </span>
  );
}

/** Completa o corregge i metadati di un audio già salvato. */
export function EditMeta({ asset }: { asset: MediaAsset }) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<MetaDraft>({
    source: asset.source ?? '',
    license: asset.license ?? '',
    licenseText: asset.licenseText ?? '',
    speaker: asset.speaker ?? '',
  });
  const [error, setError] = useState('');
  if (!open) {
    return (
      <button
        type="button"
        className="button button--secondary"
        onClick={() => setOpen(true)}
      >
        {t('listening.editMeta')}
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const meta = draftToMeta(draft);
        const problem = validateAudioMeta(meta);
        if (problem) return setError(t(problem));
        void repo.updateAudioMeta(asset.id, meta as AudioMeta).then(() => setOpen(false));
      }}
    >
      <AudioMetaFields value={draft} onChange={setDraft} idPrefix={`edit-${asset.id}`} />
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="button">
        {t('listening.saveMeta')}
      </button>
    </form>
  );
}

export function AudioSection({ lemmaId }: { lemmaId: string }) {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const { data: audio } = useRepoQuery((r) => r.listAudio(lemmaId), [lemmaId]);
  const [file, setFile] = useState<File | null>(null);
  const [draft, setDraft] = useState<MetaDraft>(EMPTY_META);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  const save = async () => {
    setError('');
    if (!file) return setError(t('listening.errors.file'));
    const problem = validateAudioFile(file) ?? validateAudioMeta(draftToMeta(draft));
    if (problem) return setError(t(problem));
    setBusy(true);
    try {
      await repo.addAudio(lemmaId, {
        name: file.name,
        type: audioMimeType(file),
        size: file.size,
        blob: file,
        meta: draftToMeta(draft) as AudioMeta,
      });
      setFile(null);
      setInputKey((k) => k + 1);
    } catch (e) {
      setError(
        e instanceof AudioQuotaError
          ? t('listening.errors.quota', { limit: e.limitMb })
          : e instanceof Error
            ? t(e.message)
            : String(e),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" aria-labelledby="audio-title">
      <h2 id="audio-title">
        {t('audio.title')} <ZhNote text="录音" />
      </h2>
      {audio && audio.length === 0 && <p className="muted">{t('listening.noAudio')}</p>}
      <ul className="plain-list">
        {audio?.map((a) => (
          <li key={a.id} className="audio-item">
            <span>
              {a.name}{' '}
              <span className="muted small">({formatBytes(a.size, i18n.language)})</span>{' '}
              {a.exampleId && (
                <span className="badge">{t('listening.sentenceAudio')}</span>
              )}
            </span>
            <AudioMetaLine asset={a} />
            <AudioPlayer blob={a.blob} label={a.name} />
            <EditMeta asset={a} />
            <button
              type="button"
              className="icon-button"
              aria-label={t('audio.delete', { name: a.name })}
              onClick={() => {
                if (window.confirm(t('audio.confirmDelete', { name: a.name }))) {
                  void repo.deleteAudio(a.id);
                }
              }}
            >
              <Trash2 aria-hidden="true" size={18} />
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="field">
          <label className="field__label" htmlFor={`audio-file-${lemmaId}`}>
            {t('audio.upload')}
          </label>
          <input
            key={inputKey}
            id={`audio-file-${lemmaId}`}
            type="file"
            accept={AUDIO_ACCEPT}
            disabled={busy}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <p className="field__hint">{t('listening.uploadHint')}</p>
        </div>
        <AudioMetaFields
          value={draft}
          onChange={setDraft}
          idPrefix={`audio-${lemmaId}`}
        />
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button" disabled={busy}>
          {t('listening.importOne')}
        </button>
      </form>
    </section>
  );
}

AudioSection.ListenButton = ListenButton;
