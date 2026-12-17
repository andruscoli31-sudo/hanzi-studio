// Migrazioni dello schema Dexie: funzioni di aggiornamento dei dati per ogni versione (lo schema è in db.ts).
import type { Transaction } from 'dexie';
import { convertHsk2Levels } from '../core/hskModel';
import { assignHskToLemmas } from '../core/hskList';
import type { Lemma, LemmaTag, Tag } from '../core/model';
import { getLoadedHskIndex } from './hskList';

/**
 * Versione 3 → 4 (fase 4, import da Hanzi SRS): aggiunge l'indice `legacyId` a lemmas, examples, srsStates
 * e reviews. Migrazione esplicita ma senza riscrittura: `legacyId` esiste solo per gli elementi importati
 * dalla vecchia app, quindi le righe già presenti restano identiche (IndexedDB non indicizza i valori assenti).
 * Qui si verifica soltanto che nessuna riga abbia un `legacyId` vuoto, che finirebbe nell'indice per sbaglio.
 * (Storia: 1 = fase 1, 2 = vuota, 3 = ripasso SRS della fase 2, 4 = legacyId, 5 = HSK 3.0, 6 = testi, 7 = audio con metadati.)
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

/**
 * Versione 4 → 5 (fase 5, modello HSK 3.0): l'app usa solo l'HSK 3.0 (livelli 1–9). I livelli salvati
 * finora erano HSK 2.0 (1–6): ogni lemma con un livello lo perde (hskLevel = null) e riceve il tag
 * `hsk2.0-n`; i lemmi senza livello restano identici. Ogni lemma cambiato scrive un evento `update`
 * nella stessa transazione, con il livello di prima, perché nessuno stato si riscrive senza traccia.
 * Lo schema non cambia indici (hskLevelSource non è indicizzato).
 */
export async function upgradeV4toV5(tx: Transaction): Promise<void> {
  const lemmas = (await tx.table('lemmas').toArray()) as Lemma[];
  const tags = (await tx.table('tags').toArray()) as Tag[];
  const links = (await tx.table('lemmaTags').toArray()) as LemmaTag[];
  const conv = convertHsk2Levels(lemmas, tags, links, () => crypto.randomUUID());
  if (conv.changes.length === 0) return;
  const device = (await tx.table('settings').get('deviceId')) as
    { value?: unknown } | undefined;
  const deviceId = typeof device?.value === 'string' ? device.value : 'migrazione';
  const now = new Date().toISOString();
  const changed = new Set(conv.changes.map((c) => c.lemmaId));
  await tx.table('tags').bulkAdd(conv.newTags);
  await tx.table('lemmaTags').bulkAdd(conv.newLinks);
  await tx.table('lemmas').bulkPut(conv.lemmas.filter((l) => changed.has(l.id)));
  await tx.table('events').bulkAdd([
    ...conv.newTags.map((t) => ({
      id: crypto.randomUUID(),
      type: 'create',
      entityType: 'tag',
      entityId: t.id,
      payload: { ...t, reason: 'migration.hsk3' },
      createdAt: now,
      deviceId,
    })),
    ...conv.changes.map((c) => ({
      id: crypto.randomUUID(),
      type: 'update',
      entityType: 'lemma',
      entityId: c.lemmaId,
      payload: {
        reason: 'migration.hsk3',
        changes: { hskLevel: { from: c.from, to: null }, tags: { added: [c.tag] } },
      },
      createdAt: now,
      deviceId,
    })),
  ]);
}

/**
 * Versione 5 → 6 (fase 7a, lettore): aggiunge la tabella `texts`, vuota. Nessun dato esistente cambia;
 * la funzione esiste per rendere esplicita la migrazione e controlla solo che la tabella nuova sia vuota.
 */
export async function upgradeV5toV6(tx: Transaction): Promise<void> {
  const count = await tx.table('texts').count();
  if (count !== 0) throw new Error('Migrazione v6: la tabella dei testi non è vuota');
}

/**
 * Versione 6 → 7 (fase 7b, ascolto): indice `exampleId` sugli audio. Gli audio salvati prima non hanno
 * fonte né licenza: ricevono `needsMetadata: true` (restano ascoltabili nella scheda, ma fuori dagli
 * esercizi finché l'utente non completa i metadati), con un evento `update` ciascuno.
 */
export async function upgradeV6toV7(tx: Transaction): Promise<void> {
  const assets = (await tx.table('mediaAssets').toArray()) as {
    id: string;
    lemmaId: string;
    name: string;
    license?: string;
  }[];
  const missing = assets.filter((a) => !a.license);
  if (!missing.length) return;
  const device = (await tx.table('settings').get('deviceId')) as
    { value?: unknown } | undefined;
  const deviceId = typeof device?.value === 'string' ? device.value : 'migrazione';
  const now = new Date().toISOString();
  for (const a of missing) {
    await tx.table('mediaAssets').update(a.id, { needsMetadata: true });
  }
  await tx.table('events').bulkAdd(
    missing.map((a) => ({
      id: crypto.randomUUID(),
      type: 'update',
      entityType: 'media',
      entityId: a.id,
      payload: {
        reason: 'migration.audioMetadata',
        lemmaId: a.lemmaId,
        name: a.name,
        changes: { needsMetadata: { from: undefined, to: true } },
      },
      createdAt: now,
      deviceId,
    })),
  );
}

/** Versione 7 → 8 (fase 7c, grammatica): due tabelle nuove e vuote, nessun dato da convertire. */
export async function upgradeV7toV8(tx: Transaction): Promise<void> {
  const states = await tx.table('grammarStates').count();
  const reviews = await tx.table('grammarReviews').count();
  if (states || reviews)
    throw new Error('Migrazione v8: le tabelle della grammatica non sono vuote');
}

/** Chiave della tabella settings con l'esito dell'assegnazione dei livelli della lista HSK 3.0. */
export const SETTING_HSK_MIGRATION = 'hsk.migration';

/**
 * Versione 8 → 9 (R2, lista HSK 3.0): ogni lemma riceve `hskState` («in lista» o «fuori lista», abbinando i
 * caratteri semplificati) e, se non ha un livello, quello della lista (`hskLevelSource: 'list'`). Un
 * livello già presente non si cambia. Ogni lemma cambiato scrive un evento `update` nella stessa
 * transazione e l'esito resta in `settings` (`hsk.migration`). Gli indici non cambiano.
 *
 * La lista si carica prima di aprire il database (vedi `HanziDb.open`): una migrazione non può aspettare
 * un'importazione dinamica senza perdere la transazione. Se per qualche motivo la lista non c'è, non si
 * scrive niente e `ensureHskStates` del repository la applica al primo avvio.
 */
export async function upgradeV8toV9(tx: Transaction): Promise<void> {
  const index = getLoadedHskIndex();
  if (!index) return;
  const lemmas = (await tx.table('lemmas').toArray()) as Lemma[];
  const result = assignHskToLemmas(lemmas, index);
  const device = (await tx.table('settings').get('deviceId')) as
    { value?: unknown } | undefined;
  const deviceId = typeof device?.value === 'string' ? device.value : 'migrazione';
  const now = new Date().toISOString();
  if (result.lemmas.length) {
    await tx.table('lemmas').bulkPut(result.lemmas);
    await tx.table('events').bulkAdd(
      result.changes.map((c) => ({
        id: crypto.randomUUID(),
        type: 'update',
        entityType: 'lemma',
        entityId: c.lemmaId,
        payload: {
          reason: 'migration.hsk-list',
          changes: {
            hskState: c.hskState,
            ...(c.hskLevel
              ? {
                  hskLevel: c.hskLevel,
                  hskLevelSource: { from: undefined, to: 'list' },
                }
              : {}),
          },
        },
        createdAt: now,
        deviceId,
      })),
    );
  }
  await tx.table('settings').put({
    key: SETTING_HSK_MIGRATION,
    value: {
      at: now,
      lemmas: lemmas.length,
      inList: result.inList,
      outOfList: result.outOfList,
      levelsAssigned: result.changes.filter((c) => c.hskLevel).length,
    },
  });
}
