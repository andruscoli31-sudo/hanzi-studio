// Migrazioni dello schema Dexie: qui si aggiungono le versioni future; contiene una migrazione d'esempio testata.
import type Dexie from 'dexie';
import { SCHEMA_V3 } from './db';

/**
 * MIGRAZIONE DI ESEMPIO (non applicata all'app): mostra come passare alla versione 4.
 * Aggiunge l'indice "partOfSpeech" e riempie i lemmi vecchi senza parte del discorso con null.
 * Per usarla davvero: aggiungere `applyExampleMigrationV4(this)` nel costruttore di HanziDb,
 * portare SCHEMA_VERSION a 4 e aggiornare i test.
 * (Le versioni reali sono in db.ts: 1 = fase 1, 2 = vuota, 3 = ripasso SRS della fase 2.)
 */
export const SCHEMA_V4_EXAMPLE = {
  ...SCHEMA_V3,
  lemmas: `${SCHEMA_V3.lemmas}, partOfSpeech`,
};

export function applyExampleMigrationV4(db: Dexie): void {
  db.version(4)
    .stores(SCHEMA_V4_EXAMPLE)
    .upgrade(async (tx) => {
      await tx
        .table('lemmas')
        .toCollection()
        .modify((lemma: { partOfSpeech?: string | null }) => {
          if (lemma.partOfSpeech === undefined) lemma.partOfSpeech = null;
        });
    });
}
