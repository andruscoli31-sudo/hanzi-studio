// Impostazioni HSK: soglia dell'aggiunta automatica (acceso/spento è nel registro) ed elenco delle copie di sicurezza prima degli aggiornamenti.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { downloadText, fileStamp } from '../../app/download';
import { HSK_AUTO_THRESHOLD } from '../../core/hskAuto';
import {
  listPreMigrationBackups,
  readPreMigrationBackup,
} from '../../data/preMigrationBackup';
import type { PreMigrationBackupInfo } from '../../data/preMigrationBackup';

export function HskSettingsSection() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const [threshold, setThreshold] = useState(String(HSK_AUTO_THRESHOLD.default));
  const [backups, setBackups] = useState<PreMigrationBackupInfo[]>([]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [th, list] = await Promise.all([
        repo.getSetting<number>('hsk.autoAddThreshold'),
        listPreMigrationBackups().catch(() => []),
      ]);
      if (!alive) return;
      if (typeof th === 'number') setThreshold(String(th));
      setBackups(list);
    })();
    return () => {
      alive = false;
    };
  }, [repo]);

  const changeThreshold = (raw: string) => {
    setThreshold(raw);
    const n = Number(raw);
    if (raw.trim() === '' || !Number.isInteger(n)) return;
    const value = Math.min(HSK_AUTO_THRESHOLD.max, Math.max(HSK_AUTO_THRESHOLD.min, n));
    void repo.setSetting('hsk.autoAddThreshold', value);
  };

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
    <fieldset className="card">
      <legend>{t('hsk.autoAdd.title')}</legend>
      <label className="field__label" htmlFor="hsk-threshold">
        {t('hsk.autoAdd.threshold')}
      </label>
      <input
        id="hsk-threshold"
        type="number"
        inputMode="numeric"
        className="input"
        min={HSK_AUTO_THRESHOLD.min}
        max={HSK_AUTO_THRESHOLD.max}
        value={threshold}
        onChange={(e) => changeThreshold(e.target.value)}
      />
      <p className="field__hint">{t('hsk.autoAdd.thresholdHint')}</p>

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
    </fieldset>
  );
}
