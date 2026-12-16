// Migrazioni dello schema Dexie: qui si aggiungono le versioni future; contiene una migrazione d'esempio testata.
import type Dexie from 'dexie';
import { SCHEMA_V1 } from './db';

/**
 * MIGRAZIONE DI ESEMPIO (non applicata all'app): mostra come passare alla versione 2.
 * Aggiunge l'indice "partOfSpeech" e riempie i lemmi vecchi senza parte del discorso con null.
 * Per usarla davvero: aggiungere `applyExampleMigrationV2(this)` nel costruttore di HanziDb,
 * portare SCHEMA_VERSION a 2 e aggiornare i test.
 */
export const SCHEMA_V2_EXAMPLE = {
  ...SCHEMA_V1,
  lemmas: `${SCHEMA_V1.lemmas}, partOfSpeech`,
};

export function applyExampleMigrationV2(db: Dexie): void {
  db.version(2)
    .stores(SCHEMA_V2_EXAMPLE)
    .upgrade(async (tx) => {
      await tx
        .table('lemmas')
        .toCollection()
        .modify((lemma: { partOfSpeech?: string | null }) => {
          if (lemma.partOfSpeech === undefined) lemma.partOfSpeech = null;
        });
    });
}
