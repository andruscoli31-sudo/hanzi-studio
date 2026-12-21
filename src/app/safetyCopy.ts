// Copia di sicurezza prima di un'operazione che cambia molto l'archivio, e ripristino completo (copia, sostituzione, preferenze).
import type { ArchiveSnapshot } from '../core/model';
import type { ArchiveRepository } from '../data/repository';
import type { SafetyCopyReason } from '../data/safetyCopies';
import { downloadText, fileStamp } from './download';
import { STUDY_SETTINGS_EVENT } from './useStudySettings';

/** Evento del browser: l'archivio è stato sostituito, le preferenze vanno rilette. */
export const ARCHIVE_RESTORED_EVENT = 'hanzi-archive-restored';

/**
 * Salva l'archivio attuale (audio compresi) tra le copie di sicurezza e lo scarica come file JSON.
 * Se la copia sul dispositivo non riesce solleva l'errore: l'operazione che segue non deve partire.
 */
export async function makeSafetyCopy(
  repo: ArchiveRepository,
  reason: SafetyCopyReason,
): Promise<void> {
  const { text } = await repo.createSafetyCopy(reason);
  try {
    downloadText(
      `hanzi-studio_copia-sicurezza_${fileStamp()}.json`,
      text,
      'application/json',
    );
  } catch {
    // Il file scaricato è una comodità in più: la copia ripristinabile è già salvata sul dispositivo.
  }
}

/** Sostituisce l'archivio con un backup già controllato (`previewRestore`), dopo la copia di sicurezza. */
export async function restoreWithSafetyCopy(
  repo: ArchiveRepository,
  snapshot: ArchiveSnapshot,
  source: string,
): Promise<void> {
  await makeSafetyCopy(repo, 'restore');
  await repo.restoreSnapshot(snapshot, source);
  window.dispatchEvent(new Event(ARCHIVE_RESTORED_EVENT));
  window.dispatchEvent(new Event(STUDY_SETTINGS_EVENT));
}
