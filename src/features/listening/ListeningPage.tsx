// Area Ascolto (fase 7b): importazione di file audio con fonte e licenza, abbinamento a lemmi o frasi, spazio, lemmi senza audio.
import { Loading } from '../../app/Quiet';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { AudioPlayer } from '../../app/AudioPlayer';
import { VoiceHelp } from '../../app/VoiceHelp';
import { formatBytes } from '../../app/download';
import {
  AUDIO_ACCEPT,
  AUDIO_SPACE_MB,
  audioMimeType,
  hasAudioMeta,
  validateAudioFile,
  validateAudioMeta,
} from '../../core/audio';
import type { AudioMeta } from '../../core/audio';
import { guessTarget } from '../../core/listening';
import type { AudioTarget } from '../../core/listening';
import { normalizeAnswer } from '../../core/production';
import type { Example, Lemma } from '../../core/model';
import { AudioQuotaError } from '../../data/repository';
import { SETTING_AUDIO_MAX_MB } from '../../data/settingKeys';
import { AudioMetaLine, EditMeta } from '../archive/AudioSection';
import { AudioMetaFields } from './AudioMetaFields';
import { EMPTY_META, draftToMeta } from './metaDraft';
import type { MetaDraft } from './metaDraft';

interface Row {
  file: File;
  /** Testo con cui l'utente indica il lemma o la frase (caratteri). */
  match: string;
  error: string | null;
}

interface Library {
  lemmas: Lemma[];
  examples: Example[];
}

/** Risolve il testo scritto dall'utente in un lemma (caratteri esatti) o in una frase d'esempio. */
function resolve(match: string, lib: Library): AudioTarget | null {
  const text = match.trim();
  if (!text) return null;
  const lemma = lib.lemmas.find((l) => l.simplified === text);
  if (lemma) return { kind: 'lemma', lemmaId: lemma.id };
  const norm = normalizeAnswer(text);
  const ex = lib.examples.find((e) => normalizeAnswer(e.chinese) === norm);
  return ex ? { kind: 'example', exampleId: ex.id } : null;
}

function initialMatch(fileName: string, lib: Library): string {
  const guess = guessTarget(fileName, lib.lemmas, lib.examples);
  if (!guess) return '';
  if (guess.kind === 'lemma')
    return lib.lemmas.find((l) => l.id === guess.lemmaId)?.simplified ?? '';
  return lib.examples.find((e) => e.id === guess.exampleId)?.chinese ?? '';
}

export function ListeningPage() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const { data: lib } = useRepoQuery(async (r): Promise<Library> => {
    const [data, examples] = await Promise.all([r.loadStudyData(), r.listAllExamples()]);
    return { lemmas: data.lemmas, examples };
  }, []);
  const { data: audio } = useRepoQuery((r) => r.listAllAudio(), []);
  const { data: usage } = useRepoQuery((r) => r.audioUsage(), []);
  const [rows, setRows] = useState<Row[]>([]);
  const [draft, setDraft] = useState<MetaDraft>(EMPTY_META);
  const [error, setError] = useState('');
  const [report, setReport] = useState('');
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const [limitDraft, setLimitDraft] = useState<string | null>(null);

  const lemmaById = useMemo(
    () => new Map((lib?.lemmas ?? []).map((l) => [l.id, l])),
    [lib],
  );
  const exampleById = useMemo(
    () => new Map((lib?.examples ?? []).map((e) => [e.id, e])),
    [lib],
  );
  const withoutAudio = useMemo(() => {
    const has = new Set(
      (audio ?? []).filter((a) => hasAudioMeta(a)).map((a) => a.lemmaId),
    );
    return (lib?.lemmas ?? []).filter((l) => !has.has(l.id));
  }, [audio, lib]);

  if (!lib || !audio || !usage) return <Loading />;

  const onFiles = (files: FileList | null) => {
    setReport('');
    setRows(
      [...(files ?? [])].map((file) => {
        const problem = validateAudioFile(file);
        return {
          file,
          match: initialMatch(file.name, lib),
          error: problem ? t(problem) : null,
        };
      }),
    );
  };

  const importAll = async () => {
    setError('');
    const meta = draftToMeta(draft);
    const metaProblem = validateAudioMeta(meta);
    if (metaProblem) return setError(t(metaProblem));
    if (!rows.length) return setError(t('listening.errors.file'));
    setBusy(true);
    let ok = 0;
    const skipped: string[] = [];
    for (const row of rows) {
      const target = resolve(row.match, lib);
      if (row.error || !target) {
        skipped.push(row.file.name);
        continue;
      }
      const lemmaId =
        target.kind === 'lemma'
          ? target.lemmaId
          : exampleById.get(target.exampleId)?.lemmaIds[0];
      if (!lemmaId) {
        skipped.push(row.file.name);
        continue;
      }
      try {
        await repo.addAudio(lemmaId, {
          name: row.file.name,
          type: audioMimeType(row.file),
          size: row.file.size,
          blob: row.file,
          meta: meta as AudioMeta,
          ...(target.kind === 'example' ? { exampleId: target.exampleId } : {}),
        });
        ok += 1;
      } catch (e) {
        if (e instanceof AudioQuotaError) {
          setError(t('listening.errors.quota', { limit: e.limitMb }));
          skipped.push(row.file.name);
          break;
        }
        skipped.push(row.file.name);
      }
    }
    setReport(
      t('listening.report', { ok, skipped: skipped.length, names: skipped.join(', ') }),
    );
    setRows([]);
    setInputKey((k) => k + 1);
    setBusy(false);
  };

  const used = formatBytes(usage.usedBytes, i18n.language);

  return (
    <section>
      <p>
        <Link to="/allenamento">← {t('train.title')}</Link>
      </p>
      <h1>{t('listening.title')}</h1>
      <p>{t('listening.lead')}</p>
      <VoiceHelp whenReady />
      <p>
        <Link
          className="button"
          to="/allenamento/sessione?modo=allenamento&c=listening&nuovi=0"
        >
          {t('listening.start')}
        </Link>
      </p>
      <h2>{t('listening.ownTitle')}</h2>
      <p>{t('listening.intro')}</p>

      <div className="card">
        <p data-testid="audio-usage">
          {t('listening.usage', { count: usage.count, used, limit: usage.limitMb })}
        </p>
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Math.round(Number(limitDraft));
            if (!Number.isFinite(n) || n < AUDIO_SPACE_MB.min || n > AUDIO_SPACE_MB.max) {
              return setError(
                t('listening.errors.limit', {
                  min: AUDIO_SPACE_MB.min,
                  max: AUDIO_SPACE_MB.max,
                }),
              );
            }
            void repo.setSetting(SETTING_AUDIO_MAX_MB, n).then(() => setLimitDraft(null));
          }}
        >
          <label className="field">
            <span className="field__label">{t('listening.limit')}</span>
            <input
              className="input"
              type="number"
              min={AUDIO_SPACE_MB.min}
              max={AUDIO_SPACE_MB.max}
              value={limitDraft ?? String(usage.limitMb)}
              onChange={(e) => setLimitDraft(e.target.value)}
            />
          </label>
          <button type="submit" className="button button--secondary">
            {t('listening.saveLimit')}
          </button>
        </form>
      </div>

      <form
        className="card"
        aria-labelledby="import-title"
        onSubmit={(e) => {
          e.preventDefault();
          void importAll();
        }}
      >
        <h2 id="import-title">{t('listening.importTitle')}</h2>
        <p className="muted small">{t('listening.importHint')}</p>
        <div className="field">
          <label className="field__label" htmlFor="listening-files">
            {t('listening.files')}
          </label>
          <input
            key={inputKey}
            id="listening-files"
            type="file"
            multiple
            accept={AUDIO_ACCEPT}
            onChange={(e) => onFiles(e.target.files)}
          />
        </div>
        {rows.length > 0 && (
          <ul className="plain-list" aria-label={t('listening.rows')}>
            {rows.map((row, i) => {
              const target = resolve(row.match, lib);
              const label =
                target?.kind === 'lemma'
                  ? `${lemmaById.get(target.lemmaId)?.simplified} ${lemmaById.get(target.lemmaId)?.pinyin}`
                  : target?.kind === 'example'
                    ? exampleById.get(target.exampleId)?.chinese
                    : null;
              return (
                <li key={i} className="listening-row">
                  <strong>{row.file.name}</strong>{' '}
                  <span className="muted small">
                    ({formatBytes(row.file.size, i18n.language)})
                  </span>
                  {row.error ? (
                    <p role="alert">{row.error}</p>
                  ) : (
                    <label className="field">
                      <span className="field__label">
                        {t('listening.matchLabel', { name: row.file.name })}
                      </span>
                      <input
                        className="input hanzi"
                        lang="zh-Hans"
                        value={row.match}
                        onChange={(e) =>
                          setRows(
                            rows.map((r, j) =>
                              j === i ? { ...r, match: e.target.value } : r,
                            ),
                          )
                        }
                      />
                      <span className="field__hint" data-testid={`match-${i}`}>
                        {label
                          ? t(
                              target?.kind === 'lemma'
                                ? 'listening.matchLemma'
                                : 'listening.matchExample',
                              {
                                label,
                              },
                            )
                          : t('listening.noMatch')}
                      </span>
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <AudioMetaFields value={draft} onChange={setDraft} idPrefix="import" />
        {error && (
          <p role="alert" className="field__error">
            {error}
          </p>
        )}
        <button type="submit" className="button" disabled={busy}>
          {t('listening.importAll')}
        </button>
        <p role="status" aria-live="polite">
          {report}
        </p>
      </form>

      <section className="card" aria-labelledby="audio-list-title">
        <h2 id="audio-list-title">{t('listening.listTitle', { count: audio.length })}</h2>
        {audio.length === 0 ? (
          <p className="muted">{t('listening.listEmpty')}</p>
        ) : (
          <ul className="plain-list">
            {audio.map((a) => {
              const lemma = lemmaById.get(a.lemmaId);
              const ex = a.exampleId ? exampleById.get(a.exampleId) : undefined;
              return (
                <li key={a.id} className="audio-item" data-testid="audio-item">
                  <span>
                    <span className="hanzi" lang="zh-Hans">
                      {ex ? ex.chinese : lemma?.simplified}
                    </span>{' '}
                    <span className="pinyin">{ex ? ex.pinyin : lemma?.pinyin}</span>{' '}
                    <span className="muted small">{a.name}</span>
                  </span>
                  <AudioMetaLine asset={a} />
                  <AudioPlayer blob={a.blob} label={a.name} />
                  <EditMeta asset={a} />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={t('audio.delete', { name: a.name })}
                    onClick={() => {
                      if (window.confirm(t('audio.confirmDelete', { name: a.name })))
                        void repo.deleteAudio(a.id);
                    }}
                  >
                    <Trash2 aria-hidden="true" size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="no-audio-title">
        <h2 id="no-audio-title">
          {t('listening.withoutAudio', { count: withoutAudio.length })}
        </h2>
        <p className="muted small">{t('listening.withoutAudioHint')}</p>
        <ul className="plain-list" data-testid="without-audio">
          {withoutAudio.slice(0, 100).map((l) => (
            <li key={l.id}>
              <Link to={`/archivio/lemma/${l.id}`}>
                <span className="hanzi" lang="zh-Hans">
                  {l.simplified}
                </span>{' '}
                <span className="pinyin">{l.pinyin}</span>
              </Link>
            </li>
          ))}
        </ul>
        {withoutAudio.length > 100 && (
          <p className="muted small">
            {t('listening.more', { count: withoutAudio.length - 100 })}
          </p>
        )}
      </section>
    </section>
  );
}
