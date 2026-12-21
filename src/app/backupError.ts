// Messaggio per l'utente quando un backup viene rifiutato o il ripristino non riesce.
import type { TFunction } from 'i18next';
import { BackupFormatError } from '../core/archiveBackup';
import { errorMessage } from '../core/errorMessage';

export function backupErrorText(t: TFunction, e: unknown): string {
  const reason =
    e instanceof BackupFormatError
      ? t(`restore.error.${e.code}`, {
          ...e.params,
          table: e.params.table ? t(`restore.table.${e.params.table}`) : '',
        })
      : errorMessage(e);
  return `${reason} ${t('restore.untouched')}`;
}
