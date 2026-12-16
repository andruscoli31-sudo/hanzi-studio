// Audio del lemma: pulsante "Ascolta" (audio personale o sintesi vocale) e gestione dei file personali.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Volume2, Trash2 } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { speakChinese } from '../../app/speech';
import { formatBytes } from '../../app/download';
import { AUDIO_ACCEPT, audioMimeType, validateAudioFile } from '../../core/audio';
import type { MediaAsset } from '../../core/model';

/** URL temporanei per riprodurre i blob, liberati quando cambiano. */
function useObjectUrls(assets: MediaAsset[] | undefined): Map<string, string> {
  const urls = useMemo(
    () => new Map((assets ?? []).map((a) => [a.id, URL.createObjectURL(a.blob)])),
    [assets],
  );
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  return urls;
}

function ListenButton({ lemmaId, text }: { lemmaId: string; text: string }) {
  const { t } = useTranslation();
  const { data: audio = [] } = useRepoQuery((r) => r.listAudio(lemmaId), [lemmaId]);
  const urls = useObjectUrls(audio);
  const [source, setSource] = useState<'personal' | 'tts'>('personal');
  const [message, setMessage] = useState('');
  const player = useRef<HTMLAudioElement | null>(null);
  const personal = audio[audio.length - 1];
  const usePersonal = personal && source === 'personal';

  const listen = async () => {
    setMessage('');
    if (usePersonal) {
      player.current?.pause();
      player.current = new Audio(urls.get(personal.id));
      try {
        await player.current.play();
      } catch {
        setMessage(t('audio.playError'));
      }
      return;
    }
    const result = await speakChinese(text);
    if (result === 'noVoice') setMessage(t('audio.noVoice'));
    if (result === 'unsupported') setMessage(t('audio.unsupported'));
  };

  return (
    <span className="listen">
      <button type="button" className="button" onClick={() => void listen()}>
        <Volume2 aria-hidden="true" size={18} /> {t('audio.listen')}
      </button>
      {personal && (
        <fieldset className="segmented segmented--small">
          <legend className="sr-only">{t('audio.source')}</legend>
          <label>
            <input
              type="radio"
              name={`source-${lemmaId}`}
              checked={source === 'personal'}
              onChange={() => setSource('personal')}
            />
            {t('audio.personal')}
          </label>
          <label>
            <input
              type="radio"
              name={`source-${lemmaId}`}
              checked={source === 'tts'}
              onChange={() => setSource('tts')}
            />
            {t('audio.tts')}
          </label>
        </fieldset>
      )}
      <span role="status" aria-live="polite" className="field__warning">
        {message}
      </span>
    </span>
  );
}

export function AudioSection({ lemmaId }: { lemmaId: string }) {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const { data: audio } = useRepoQuery((r) => r.listAudio(lemmaId), [lemmaId]);
  const urls = useObjectUrls(audio);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined, input: HTMLInputElement) => {
    setError('');
    if (!file) return;
    const problem = validateAudioFile(file);
    if (problem) {
      setError(t(problem));
      input.value = '';
      return;
    }
    setBusy(true);
    try {
      await repo.addAudio(lemmaId, {
        name: file.name,
        type: audioMimeType(file),
        size: file.size,
        blob: file,
      });
    } finally {
      setBusy(false);
      input.value = '';
    }
  };

  return (
    <section className="card" aria-labelledby="audio-title">
      <h2 id="audio-title">{t('audio.title')}</h2>
      {audio && audio.length === 0 && <p className="muted">{t('audio.none')}</p>}
      <ul className="plain-list">
        {audio?.map((a) => (
          <li key={a.id} className="audio-item">
            <span>
              {a.name}{' '}
              <span className="muted small">({formatBytes(a.size, i18n.language)})</span>
            </span>
            {urls.get(a.id) && (
              <audio controls preload="none" src={urls.get(a.id)} aria-label={a.name} />
            )}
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
      <div className="field">
        <label className="field__label" htmlFor={`audio-file-${lemmaId}`}>
          {t('audio.upload')}
        </label>
        <input
          id={`audio-file-${lemmaId}`}
          type="file"
          accept={AUDIO_ACCEPT}
          disabled={busy}
          aria-describedby={`audio-hint-${lemmaId}${error ? ` audio-error-${lemmaId}` : ''}`}
          onChange={(e) => void onFile(e.target.files?.[0], e.target)}
        />
        <p id={`audio-hint-${lemmaId}`} className="field__hint">
          {t('audio.uploadHint')}
        </p>
        {error && (
          <p id={`audio-error-${lemmaId}`} className="field__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}

AudioSection.ListenButton = ListenButton;
