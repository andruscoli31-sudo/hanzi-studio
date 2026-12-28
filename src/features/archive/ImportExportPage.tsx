// Import ed export dell'archivio: CSV (Excel), JSON completo e resoconto per il tutor; import CSV con anteprima, deduplica e report.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, Upload } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { downloadText, fileStamp, formatBytes } from '../../app/download';
import { errorMessage } from '../../core/errorMessage';
import { importReportCsv } from '../../core/archiveCsv';
import type { ImportPlan } from '../../core/archiveCsv';
import { SEED_RELATIONS, SEED_SOURCE } from '../../core/relationSeedData';
import type { SeedPair } from '../../core/relationSeed';
import type { SavedRelationKind } from '../../core/model';
import { RestoreSection } from './RestoreSection';
import { TutorReportSection } from './TutorReportSection';

const PREVIEW_ROWS = 200;

export function ImportExportPage() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const [exported, setExported] = useState('');
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [fileName, setFileName] = useState('');
  const [done, setDone] = useState<ImportPlan | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  /** Quanti audio ci sono e quanto pesano nel JSON (i file in testo base64 crescono di un terzo). */
  const [audio, setAudio] = useState({ count: 0, bytes: 0 });
  useEffect(() => {
    void repo
      .audioUsage()
      .then((u) => setAudio({ count: u.count, bytes: Math.ceil(u.usedBytes / 3) * 4 }));
  }, [repo]);

  const [seedNote, setSeedNote] = useState('');
  /** Carica il file Wiktionary solo quando serve (6 MB), poi importa parole esterne e relazioni. */
  const importWiktionary = async () => {
    setSeedNote('');
    const data = await import('../../data/relazioni-wiktionary-zh.json');
    const words = data.words as unknown as Record<string, readonly [string, string]>;
    // Nel file ogni coppia è [da, a, tipo]: qui diventa un oggetto.
    const pairs = (data.pairs as unknown as [string, string, SavedRelationKind][]).map(
      ([from, to, kind]) => ({ from, to, kind }),
    );
    const r = await repo.importWordRelations(pairs, words, 'wiktionary-zh-cc-by-sa');
    setSeedNote(
      t('io.seed.wiktResult', {
        words: r.words,
        created: r.created,
        duplicates: r.duplicates,
      }),
    );
  };

  const importSeed = async (pairs: SeedPair[], source: string) => {
    setSeedNote('');
    const r = await repo.importRelationSeed(pairs, source);
    setSeedNote(
      t('io.seed.result', {
        created: r.created,
        missing: r.missing,
        duplicates: r.duplicates,
      }),
    );
  };

  const exportCsv = async () => {
    const csv = await repo.exportCsv();
    downloadText(`hanzi-studio_${fileStamp()}.csv`, csv, 'text/csv');
    setExported(t('io.exportedCsv'));
  };
  const exportJson = async (includeMedia: boolean) => {
    setExported('');
    try {
      const snapshot = await repo.exportJson({ includeMedia });
      downloadText(
        `hanzi-studio_${includeMedia ? 'con-audio_' : ''}${fileStamp()}.json`,
        JSON.stringify(snapshot, null, 2),
        'application/json',
      );
      setExported(t(includeMedia ? 'io.exportedJsonAudio' : 'io.exportedJson'));
    } catch (e) {
      // Per esempio la memoria che non basta per molti audio.
      setExported(t('io.exportError', { message: errorMessage(e) }));
    }
  };

  const onFile = async (file: File | undefined) => {
    setPlan(null);
    setDone(null);
    setError('');
    if (!file) return;
    setFileName(file.name);
    try {
      const p = await repo.previewCsvImport(await file.text());
      if (p.missingColumns.length)
        setError(t('io.missingColumns', { columns: p.missingColumns.join(', ') }));
      else setPlan(p);
    } catch {
      setError(t('io.readError'));
    }
  };

  const confirm = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      setDone(await repo.applyCsvImport(plan));
      setPlan(null);
    } finally {
      setBusy(false);
    }
  };

  const summary = (p: ImportPlan) => (
    <ul className="counts">
      <li>
        <strong>{p.counts.new}</strong> {t('io.outcome.new')}
      </li>
      <li>
        <strong>{p.counts.update}</strong> {t('io.outcome.update')}
      </li>
      <li>
        <strong>{p.counts.skip}</strong> {t('io.outcome.skip')}
      </li>
    </ul>
  );

  return (
    <section>
      <p>
        <Link className="back-link" to="/archivio">
          ← {t('lemma.backToArchive')}
        </Link>
      </p>
      <h1>{t('io.title')}</h1>

      <section className="card" aria-labelledby="export-title">
        <h2 id="export-title">{t('io.export')}</h2>
        <p>{t('io.exportHint')}</p>
        <div className="toolbar">
          <button type="button" className="button" onClick={() => void exportCsv()}>
            <Download aria-hidden="true" size={18} /> {t('io.exportCsv')}
          </button>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void exportJson(false)}
          >
            <Download aria-hidden="true" size={18} /> {t('io.exportJson')}
          </button>
          <button
            type="button"
            className="button button--secondary"
            disabled={audio.count === 0}
            onClick={() => void exportJson(true)}
          >
            <Download aria-hidden="true" size={18} /> {t('io.exportJsonAudio')}
          </button>
        </div>
        <p className="muted">
          {audio.count === 0
            ? t('io.audioNone')
            : t('io.audioSize', {
                count: audio.count,
                size: formatBytes(audio.bytes, i18n.language),
              })}
        </p>
        <p role="status" aria-live="polite" className="status--ok">
          {exported}
        </p>
      </section>

      <TutorReportSection />

      <RestoreSection />

      <section className="card" aria-labelledby="seed-title">
        <h2 id="seed-title">{t('io.seed.title')}</h2>
        <p>{t('io.seed.hint')}</p>
        <p>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void importSeed(SEED_RELATIONS, SEED_SOURCE)}
          >
            {t('io.seed.button')}
          </button>
        </p>
        <p>{t('io.seed.wiktHint')}</p>
        <p>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void importWiktionary()}
          >
            {t('io.seed.wiktButton')}
          </button>
        </p>
        {seedNote && <p role="status">{seedNote}</p>}
      </section>

      <section className="card" aria-labelledby="import-title">
        <h2 id="import-title">{t('io.import')}</h2>
        <p>{t('io.importHint')}</p>
        <div className="field">
          <label className="field__label" htmlFor="import-file">
            <Upload aria-hidden="true" size={18} /> {t('io.chooseFile')}
          </label>
          <input
            id="import-file"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </div>
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}

        {plan && (
          <div aria-labelledby="preview-title">
            <h3 id="preview-title">{t('io.preview', { file: fileName })}</h3>
            {summary(plan)}
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">
                  {t('io.preview', { file: fileName })}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{t('io.col.line')}</th>
                    <th scope="col">{t('io.col.outcome')}</th>
                    <th scope="col">{t('io.col.lemma')}</th>
                    <th scope="col">{t('io.col.reason')}</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.rows.slice(0, PREVIEW_ROWS).map((r) => (
                    <tr key={r.line} className={`row--${r.outcome}`}>
                      <td>{r.line}</td>
                      <td>{t(`io.outcomeOne.${r.outcome}`)}</td>
                      <td>
                        <span className="hanzi" lang="zh-CN">
                          {r.simplified}
                        </span>{' '}
                        {r.pinyin}
                      </td>
                      <td>{t(`io.reason.${r.reason}`)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {plan.rows.length > PREVIEW_ROWS && (
              <p className="muted">{t('io.previewTruncated', { count: PREVIEW_ROWS })}</p>
            )}
            <div className="toolbar">
              <button
                type="button"
                className="button"
                disabled={busy || plan.counts.new + plan.counts.update === 0}
                onClick={() => void confirm()}
              >
                {t('io.confirm')}
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setPlan(null)}
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}

        {done && (
          <div role="status">
            <h3>{t('io.done')}</h3>
            {summary(done)}
            <button
              type="button"
              className="button button--secondary"
              onClick={() =>
                downloadText(
                  `hanzi-studio_import-report_${fileStamp()}.csv`,
                  importReportCsv(done),
                  'text/csv',
                )
              }
            >
              <Download aria-hidden="true" size={18} /> {t('io.downloadReport')}
            </button>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="legacy-title">
        <h2 id="legacy-title">{t('legacy.title')}</h2>
        <p>{t('legacy.entryHint')}</p>
        <Link className="button button--secondary" to="/archivio/import-hanzi-srs">
          <Upload aria-hidden="true" size={18} /> {t('legacy.entry')}
        </Link>
      </section>
    </section>
  );
}
