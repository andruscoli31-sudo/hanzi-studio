// Migrazioni dello schema Dexie: funzioni di aggiornamento dei dati per ogni versione (lo schema è in db.ts).
import type { Transaction } from 'dexie';
import { convertHsk2Levels } from '../core/hskModel';
import type { Lemma, LemmaTag, Tag } from '../core/model';

/**
 * Versione 3 → 4 (fase 4, import da Hanzi SRS): aggiunge l'indice `legacyId` a lemmas, examples, srsStates
 * e reviews. Migrazione esplicita ma senza riscrittura: `legacyId` esiste solo per gli elementi importati
 * dalla vecchia app, quindi le righe già presenti restano identiche (IndexedDB non indicizza i valori assenti).
 * Qui si verifica soltanto che nessuna riga abbia un `legacyId` vuoto, che finirebbe nell'indice per sbaglio.
 * (Storia: 1 = fase 1, 2 = vuota, 3 = ripasso SRS della fase 2, 4 = legacyId, 5 = HSK 3.0, 6 = testi.)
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
