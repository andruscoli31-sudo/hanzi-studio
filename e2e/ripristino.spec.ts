// Test end-to-end del ciclo esporta → svuota → ripristina, con audio, file alterato e copia di sicurezza ripristinabile.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seed } from './seed';

/** Tutte le tabelle dell'archivio lette direttamente da IndexedDB, con gli audio come byte. */
const dump = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const out: Record<string, Record<string, unknown>[]> = {};
    for (const name of [...db.objectStoreNames]) {
      const rows = await new Promise<Record<string, unknown>[]>((resolve) => {
        const q = db.transaction(name).objectStore(name).getAll();
        q.onsuccess = () => resolve(q.result);
      });
      out[name] = await Promise.all(
        rows.map(async (r) =>
          r.blob instanceof Blob
            ? { ...r, blob: [...new Uint8Array(await r.blob.arrayBuffer())] }
            : r,
        ),
      );
    }
    db.close();
    return out;
  });

/**
 * Aggiunge un audio inventato (4 byte) al primo lemma e completa i lemmi di `seed` con `hskState` (lista HSK), che nell'app
 * ogni lemma ha: senza, il ripristino lo assegna dalla lista HSK e i lemmi non sarebbero uguali.
 */
const completeSeed = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open('hanzi-studio');
        r.onsuccess = () => {
          const tx = r.result.transaction(['mediaAssets', 'lemmas'], 'readwrite');
          const lemmas = tx.objectStore('lemmas');
          lemmas.getAll().onsuccess = (e) => {
            for (const l of (e.target as IDBRequest<{ simplified: string }[]>).result)
              lemmas.put({
                ...l,
                hskState: '一丁七'.includes(l.simplified) ? 'in lista' : 'fuori lista',
              });
          };
          tx.objectStore('mediaAssets').put({
            id: 'audio-1',
            lemmaId: 'lemma-00000',
            type: 'audio',
            name: 'prova.wav',
            mimeType: 'audio/wav',
            size: 4,
            source: 'suono di prova',
            license: 'own',
            createdAt: '2026-01-01T00:00:00.000Z',
            blob: new Blob([new Uint8Array([0, 255, 128, 7])], { type: 'audio/wav' }),
          });
          tx.oncomplete = () => {
            r.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );

/** Svuota tutte le tabelle, come un dispositivo nuovo. */
const wipe = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const r = indexedDB.open('hanzi-studio');
        r.onsuccess = () => {
          const names = [...r.result.objectStoreNames];
          const tx = r.result.transaction(names, 'readwrite');
          for (const n of names) tx.objectStore(n).clear();
          tx.oncomplete = () => {
            r.result.close();
            resolve();
          };
        };
      }),
  );

const TABLES = ['lemmas', 'examples', 'srsStates', 'mediaAssets', 'reviews', 'tags'];
const pick = (d: Awaited<ReturnType<typeof dump>>) =>
  Object.fromEntries(TABLES.map((t) => [t, d[t]]));

test('esporta → svuota → ripristina: dati identici, e la copia di sicurezza riporta indietro', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 5,
    examples: 2,
    withStates: { count: 3, competencies: ['recognition', 'pinyin'] },
  });
  await completeSeed(page);
  await page.goto('/archivio/import-export');

  // La dimensione degli audio è scritta prima di esportare; l'export normale non li contiene.
  await expect(page.getByText('Con 1 audio il file cresce di circa 8 B')).toBeVisible();
  const [plain] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Esporta JSON', exact: true }).click(),
  ]);
  expect(readFileSync((await plain.path())!, 'utf-8')).not.toContain('dataBase64');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Esporta JSON con gli audio' }).click(),
  ]);
  const text = readFileSync((await download.path())!, 'utf-8');
  const before = await dump(page);

  await wipe(page);
  await page.goto('/archivio/import-export');
  const upload = (body: string) =>
    page.getByLabel('Scegli un file JSON').setInputFiles({
      name: 'mio.json',
      mimeType: 'application/json',
      buffer: Buffer.from(body),
    });

  // Un file alterato e uno troncato si rifiutano, senza toccare nulla.
  await upload(text.replace('significato 0', 'significato X'));
  await expect(page.getByRole('alert')).toContainText(
    'Il codice di controllo non corrisponde',
  );
  await expect(page.getByRole('alert')).toContainText(
    "L'archivio non è stato modificato",
  );
  await upload(text.slice(0, 500));
  await expect(page.getByRole('alert')).toContainText('non è un JSON leggibile');
  expect((await dump(page)).lemmas).toHaveLength(0);

  // Il file giusto: anteprima, poi conferma con copia di sicurezza.
  await upload(text);
  const row = page.getByTestId('restore-lemmas');
  await expect(row).toContainText('Lemmi');
  await expect(row.getByRole('cell')).toHaveText(['5', '0', '0']);
  expect((await dump(page)).lemmas).toHaveLength(0);
  await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: "Sostituisci l'archivio" }).click(),
  ]);
  await expect(page.getByText('Archivio ripristinato.')).toBeVisible();
  const after = await dump(page);
  expect(pick(after)).toEqual(pick(before));
  const ids = new Set(after.events.map((e) => e.id));
  // Tutti gli eventi, tranne quelli degli export, che nascono dopo la fotografia dell'archivio.
  expect(before.events.filter((e) => e.type !== 'export' && !ids.has(e.id))).toEqual([]);
  expect(after.settings).toContainEqual({ key: 'srs.matching', value: false });

  // La copia di prima (archivio vuoto) è in elenco: si ripristina con la stessa anteprima.
  const copies = page.getByTestId('safety-copies').getByRole('listitem');
  await expect(copies).toHaveCount(1);
  await expect(copies.first()).toContainText('0 lemmi');
  await copies.first().getByRole('button', { name: 'Ripristina' }).click();
  await expect(row.getByRole('cell')).toHaveText(['0', '0', '5 (tolti: 5)']);
  await page.getByRole('button', { name: "Sostituisci l'archivio" }).click();
  await expect(copies).toHaveCount(2);
  await expect.poll(async () => (await dump(page)).lemmas.length).toBe(0);

  // Quella fatta un attimo fa ha i 5 lemmi e l'audio: si torna indietro, poi si elimina a richiesta.
  await copies
    .filter({ hasText: '5 lemmi' })
    .getByRole('button', { name: 'Ripristina' })
    .click();
  await page.getByRole('button', { name: "Sostituisci l'archivio" }).click();
  await expect(copies).toHaveCount(3);
  await expect.poll(async () => pick(await dump(page))).toEqual(pick(before));
  page.on('dialog', (d) => void d.accept());
  await copies.first().getByRole('button', { name: 'Elimina' }).click();
  await expect(copies).toHaveCount(2);
});
