// Test end-to-end dell'archivio: creazione e ricerca, export CSV, import CSV con duplicato.
import { expect, test } from '@playwright/test';
import { disableHskAutoAdd } from './seed';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

async function createLemma(
  page: Page,
  simplified: string,
  pinyin: string,
  meaning: string,
) {
  await page.goto('/archivio/nuovo');
  await page.getByLabel('Caratteri semplificati *').fill(simplified);
  await page.getByLabel('Pinyin *').fill(pinyin);
  await page.getByLabel('Significati in italiano *').fill(meaning);
  await page.getByRole('button', { name: 'Salva', exact: true }).click();
}

test('crea un lemma e lo trova con la ricerca', async ({ page }) => {
  await createLemma(page, '影响', 'ying3xiang3', 'influenza\ninfluire');
  await expect(page.getByRole('heading', { level: 1, name: '影响' })).toBeVisible();
  await expect(page.getByText('yǐngxiǎng').first()).toBeVisible();
  await expect(page.getByText('Creazione')).toBeVisible(); // cronologia

  // Errori accanto ai campi
  await page.goto('/archivio/nuovo');
  await page.getByLabel('Caratteri semplificati *').fill('abc');
  await page.getByRole('button', { name: 'Salva', exact: true }).click();
  await expect(page.getByText('Usa solo caratteri cinesi')).toBeVisible();
  await expect(page.getByText('Inserisci il pinyin.')).toBeVisible();

  // Avviso di duplicato (stessi caratteri, pinyin scritto con i diacritici)
  await createLemma(page, '影响', 'yǐngxiǎng', 'effetto');
  await expect(page.getByRole('alert')).toContainText('Possibile duplicato');
  await page.getByRole('button', { name: 'Annulla' }).first().click();

  await createLemma(page, '城市', 'chéngshì', 'città');
  await expect(page.getByRole('heading', { level: 1, name: '城市' })).toBeVisible();

  await page.goto('/archivio');
  const search = page.getByRole('searchbox', { name: 'Cerca' });
  const list = page.getByRole('list', { name: "Lemmi dell'archivio" });
  for (const [query, expected] of [
    ['yingxiang', '影响'],
    ['yǐngxiǎng', '影响'],
    ['ying3', '影响'],
    ['影', '影响'],
    ['citta', '城市'],
    ['chengshi', '城市'],
  ]) {
    await search.fill(query);
    await expect(list.getByRole('link')).toHaveCount(1);
    await expect(list).toContainText(expected);
  }
  await search.fill('ying2');
  await expect(page.getByText('Nessun lemma corrisponde')).toBeVisible();
});

test('esporta l’archivio in CSV leggibile da Excel', async ({ page }) => {
  await createLemma(page, '你好', 'ni3hao3', 'ciao, salve');
  await expect(page.getByRole('heading', { level: 1, name: '你好' })).toBeVisible();
  await page.goto('/archivio/import-export');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Esporta CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^hanzi-studio_.*\.csv$/);
  const text = readFileSync((await download.path())!, 'utf-8');
  expect(text.charCodeAt(0)).toBe(0xfeff); // BOM UTF-8 per Excel
  const lines = text.slice(1).split('\r\n');
  expect(lines[0]).toBe(
    'id,simplified,pinyin,pinyin_numeric,meanings_it,meanings_en,part_of_speech,hsk_level,notes,category,tags,archived,created_at,updated_at',
  );
  expect(lines[1]).toMatch(/^[0-9a-f-]{36},你好,nǐhǎo,ni3hao3,"ciao, salve",/);
});

test('importa un CSV con anteprima, duplicato e report', async ({ page }) => {
  await disableHskAutoAdd(page);
  await createLemma(page, '你好', 'ni3hao3', 'ciao');
  await expect(page.getByRole('heading', { level: 1, name: '你好' })).toBeVisible();
  await page.goto('/archivio/import-export');

  const csv = [
    'simplified,pinyin,meanings_it,hsk_level,tags',
    '你好,nǐhǎo,"ciao | salve",1,saluti', // stesso lemma: aggiornato, non duplicato
    '书,shu1,libro,1,',
    '书,shū,libro,1,', // duplicato nel file
    'abc,ma1,x,,', // caratteri non validi
  ].join('\n');
  await page.getByLabel('Scegli un file CSV').setInputFiles({
    name: 'prova.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv, 'utf-8'),
  });
  await expect(
    page.getByRole('heading', { name: 'Anteprima di prova.csv' }),
  ).toBeVisible();
  const table = page.getByRole('table');
  await expect(table.getByRole('row')).toHaveCount(5);
  await expect(table).toContainText('Stessi caratteri e pinyin: aggiornato');
  await expect(table).toContainText('Duplicato di una riga precedente del file');
  await expect(table).toContainText('Caratteri mancanti o non cinesi');

  await page.getByRole('button', { name: "Conferma l'import" }).click();
  await expect(page.getByRole('heading', { name: 'Import completato' })).toBeVisible();
  const [report] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Scarica il report (CSV)' }).click(),
  ]);
  const reportText = readFileSync((await report.path())!, 'utf-8');
  expect(reportText).toContain('2,update,matchedByForm');
  expect(reportText).toContain('4,skip,duplicateInFile');

  await page.goto('/archivio');
  await expect(page.getByText('2 lemmi')).toBeVisible();
  await page.getByRole('link', { name: /你好/ }).click();
  await expect(page.getByText('salve')).toBeVisible();
  await expect(page.getByText('#saluti')).toBeVisible();
});
