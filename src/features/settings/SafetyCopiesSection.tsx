// Elenco delle copie di sicurezza fatte prima degli aggiornamenti della struttura dei dati, da scaricare.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { downloadText, fileStamp } from '../../app/download';
import {
  listPreMigrationBackups,
  readPreMigrationBackup,
} from '../../data/preMigrationBackup';
import type { PreMigrationBackupInfo } from '../../data/preMigrationBackup';

export function SafetyCopiesSection() {
  const { t, i18n } = useTranslation();
  const [backups, setBackups] = useState<PreMigrationBackupInfo[]>([]);

  useEffect(() => {
    let alive = true;
    void listPreMigrationBackups()
      .catch(() => [])
      .then((list) => {
        if (alive) setBackups(list);
      });
    return () => {
      alive = false;
    };
  }, []);

  const download = async (id: string) => {
    const backup = await readPreMigrationBackup(id);
    if (!backup) return;
    downloadText(
      `hanzi-studio-copia-v${backup.fromVersion}-${fileStamp()}.json`,
      JSON.stringify(backup),
      'application/json',
    );
  };

  return (
    <>
      <h3>{t('hsk.backups.title')}</h3>
      <p className="field__hint">{t('hsk.backups.intro')}</p>
      {backups.length === 0 ? (
        <p className="muted">{t('hsk.backups.none')}</p>
      ) : (
        <ul className="plain-list">
          {backups.map((b) => (
            <li key={b.id}>
              {t('hsk.backups.row', {
                date: new Date(b.createdAt).toLocaleString(i18n.language),
                from: b.fromVersion,
                to: b.toVersion,
                count: b.counts.lemmas ?? 0,
              })}{' '}
              <button
                type="button"
                className="button button--secondary"
                onClick={() => void download(b.id)}
              >
                {t('hsk.backups.download')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
