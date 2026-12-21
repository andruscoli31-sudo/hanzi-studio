// Ripristino dell'archivio da un file JSON o da una copia di sicurezza di questo dispositivo, sempre con anteprima e conferma.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { backupErrorText } from '../../app/backupError';
import { downloadText, fileStamp, formatBytes } from '../../app/download';
import { restoreWithSafetyCopy } from '../../app/safetyCopy';
import type { RestorePreview } from '../../core/archiveBackup';
import type { ArchiveSnapshot } from '../../core/model';
import type { SafetyCopyInfo } from '../../data/safetyCopies';
import { RestorePreviewPanel } from './RestorePreviewPanel';

interface Pending {
  /** Dove si apre l'anteprima: sotto il file o sotto le copie. */
  from: 'file' | 'copy';
  title: string;
  source: string;
  snapshot: ArchiveSnapshot;
  preview: RestorePreview;
}
interface Message {
  from: Pending['from'];
  ok: boolean;
  text: string;
}

export function RestoreSection() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const [copies, setCopies] = useState<SafetyCopyInfo[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  /** L'ultima richiesta vince: un file grande letto in ritardo non sostituisce la scelta successiva. */
  const request = useRef(0);

  const reload = useCallback(() => {
    void repo.listSafetyCopies().then(setCopies, () => setCopies([]));
  }, [repo]);
  useEffect(reload, [reload]);

  const date = (iso: string) => new Date(iso).toLocaleString(i18n.language);

  const open = async (
    from: Pending['from'],
    title: string,
    source: string,
    read: () => Promise<string | null>,
  ) => {
    const id = ++request.current;
    setPending(null);
    setMessage(null);
    try {
      const result = await repo.previewRestore((await read()) ?? '');
      if (id === request.current) setPending({ from, title, source, ...result });
    } catch (e) {
      if (id === request.current)
        setMessage({ from, ok: false, text: backupErrorText(t, e) });
    }
  };

  const confirm = async () => {
    if (!pending) return;
    const { from, snapshot, source } = pending;
    setBusy(true);
    try {
      await restoreWithSafetyCopy(repo, snapshot, source);
      setPending(null);
      if (input.current) input.current.value = '';
      setMessage({ from, ok: true, text: t('restore.done') });
    } catch (e) {
      setMessage({ from, ok: false, text: backupErrorText(t, e) });
    } finally {
      setBusy(false);
      reload();
    }
  };

  const downloadCopy = async (copy: SafetyCopyInfo) => {
    const text = await repo.readSafetyCopy(copy.id);
    if (text)
      downloadText(
        `hanzi-studio_copia-sicurezza_${fileStamp(new Date(copy.createdAt))}.json`,
        text,
        'application/json',
      );
  };

  const removeCopy = async (copy: SafetyCopyInfo) => {
    if (
      !window.confirm(t('restore.copies.confirmDelete', { date: date(copy.createdAt) }))
    )
      return;
    await repo.deleteSafetyCopy(copy.id);
    setPending(null);
    setMessage({ from: 'copy', ok: true, text: t('restore.copies.deleted') });
    reload();
  };

  const outcome = (from: Pending['from']) => (
    <>
      {pending?.from === from && (
        <RestorePreviewPanel
          title={pending.title}
          preview={pending.preview}
          busy={busy}
          onConfirm={() => void confirm()}
          onCancel={() => setPending(null)}
        />
      )}
      {message?.from === from && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={message.ok ? 'status--ok' : 'field__error'}
        >
          {message.text}
        </p>
      )}
    </>
  );

  return (
    <>
      <section className="card" aria-labelledby="restore-title">
        <h2 id="restore-title">{t('restore.title')}</h2>
        <p>{t('restore.hint')}</p>
        <div className="field">
          <label className="field__label" htmlFor="restore-file">
            <Upload aria-hidden="true" size={18} /> {t('restore.chooseFile')}
          </label>
          <input
            id="restore-file"
            ref={input}
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                void open('file', t('restore.preview', { name: file.name }), 'file', () =>
                  file.text(),
                );
            }}
          />
        </div>
        {outcome('file')}
      </section>

      <section className="card" aria-labelledby="copies-title">
        <h2 id="copies-title">{t('restore.copies.title')}</h2>
        <p>{t('restore.copies.hint')}</p>
        {copies.length === 0 && <p className="muted">{t('restore.copies.empty')}</p>}
        <ul className="plain-list manage-list" data-testid="safety-copies">
          {copies.map((c) => (
            <li key={c.id}>
              <span>
                {date(c.createdAt)} — {t('backup.lemmaCount', { count: c.lemmaCount })},{' '}
                {formatBytes(c.bytes, i18n.language)}{' '}
                <span className="muted small">
                  {t(`restore.copies.reason.${c.reason}`)}
                </span>
              </span>
              <span className="toolbar">
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={busy}
                  onClick={() =>
                    void open(
                      'copy',
                      t('restore.preview', { name: date(c.createdAt) }),
                      `safety:${c.id}`,
                      () => repo.readSafetyCopy(c.id),
                    )
                  }
                >
                  {t('restore.copies.restore')}
                </button>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => void downloadCopy(c)}
                >
                  {t('restore.copies.download')}
                </button>
                <button
                  type="button"
                  className="link-button"
                  disabled={busy}
                  onClick={() => void removeCopy(c)}
                >
                  {t('restore.copies.delete')}
                </button>
              </span>
            </li>
          ))}
        </ul>
        {outcome('copy')}
      </section>
    </>
  );
}
