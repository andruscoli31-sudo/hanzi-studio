// Copia di sicurezza locale prima di un'operazione che cambia molto l'archivio (ripristino, import da Hanzi SRS).
import type { ArchiveRepository } from '../data/repository';
import { downloadText, fileStamp } from './download';

/** Chiave della tabella settings con l'ultima copia di sicurezza. */
export const SETTING_SAFETY_COPY = 'backup.safetyCopy';

/** Salva l'archivio attuale nelle impostazioni e lo scarica come file JSON (come nella fase 1). */
export async function makeSafetyCopy(repo: ArchiveRepository): Promise<void> {
  const safety = await repo.snapshot({ includeMedia: true });
  await repo.setSetting(SETTING_SAFETY_COPY, {
    createdAt: safety.exportedAt,
    snapshot: safety,
  });
  downloadText(
    `hanzi-studio_copia-sicurezza_${fileStamp()}.json`,
    JSON.stringify(safety),
    'application/json',
  );
}
