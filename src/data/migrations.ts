// Migrazioni dello schema Dexie: funzioni di aggiornamento dei dati per ogni versione (lo schema è in db.ts).
import type { Transaction } from 'dexie';

/**
 * Versione 3 → 4 (fase 4, import da Hanzi SRS): aggiunge l'indice `legacyId` a lemmas, examples, srsStates
 * e reviews. Migrazione esplicita ma senza riscrittura: `legacyId` esiste solo per gli elementi importati
 * dalla vecchia app, quindi le righe già presenti restano identiche (IndexedDB non indicizza i valori assenti).
 * Qui si verifica soltanto che nessuna riga abbia un `legacyId` vuoto, che finirebbe nell'indice per sbaglio.
 * (Storia: 1 = fase 1, 2 = vuota, 3 = ripasso SRS della fase 2, 4 = legacyId.)
 */
export async function upgradeV3toV4(tx: Transaction): Promise<void> {
  for (const table of ['lemmas', 'examples', 'srsStates', 'reviews']) {
    await tx
      .table(table)
      .toCollection()
      .modify((row: { legacyId?: unknown }) => {
        if ('legacyId' in row && (row.legacyId === null || row.legacyId === '')) {
          delete row.legacyId;
        }
      });
  }
}
