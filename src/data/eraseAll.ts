// «Elimina tutto»: svuota questo dispositivo. L'unico punto in cui sparisce anche il registro degli eventi.
import Dexie from 'dexie';
import type { DataServices } from './index';
import { BACKUP_DB_NAME } from './preMigrationBackup';

/** L'uscita dall'account non è riuscita: con l'account collegato i dati tornerebbero da soli. Niente è stato toccato. */
export class StillSignedInError extends Error {
  constructor() {
    super('still-signed-in');
  }
}

/** Appunti di Studio in localStorage. Restano tema, lingua e aspetto, e le chiavi in comune con Interactive. */
const isStudioNote = (key: string): boolean =>
  key.startsWith('hanzi-studio.') ||
  key.startsWith('hanzi.attivita.') ||
  key === 'hanzi.pond.greeted';

function forgetNotes(): void {
  try {
    Object.keys(localStorage)
      .filter(isStudioNote)
      .forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem('hanzi.sessione');
  } catch {
    /* senza memoria non c'è niente da togliere */
  }
}

/**
 * Ordine voluto: prima si ferma tutto e si esce dall'account, poi si cancella. Così una cancellazione locale
 * non viene mai scambiata per una modifica da mandare online o agli altri dispositivi.
 * Dopo, chi chiama ricarica la pagina: i servizi non sono più utilizzabili.
 */
export async function eraseEverything({
  repo,
  backup,
  bridge,
  sync,
}: Pick<DataServices, 'repo' | 'backup' | 'bridge' | 'sync'>): Promise<void> {
  if (backup.remote && (await backup.remote.getUser())) {
    await backup.remote.signOut();
    if (await backup.remote.getUser()) throw new StillSignedInError();
  }
  backup.stop();
  bridge.stop();
  await sync.disconnect(async () => {
    await repo.eraseArchive();
    await Dexie.delete(BACKUP_DB_NAME);
    await bridge.forgetStudio();
  });
  forgetNotes();
}
