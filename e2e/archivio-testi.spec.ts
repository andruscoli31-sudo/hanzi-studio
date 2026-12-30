// Test end-to-end di «Nuovo testo»: evidenziazione delle parole nuove e salvataggio come testo.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('Nuovo testo evidenzia le parole non in archivio e salva il testo', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/immersione/nuovo');
  await page.getByLabel(/^Testo/).fill('今天我很高兴。');
  await page.getByRole('button', { name: 'Guarda le parole nuove' }).click();
  await expect(page.getByTestId('read-text')).toBeVisible();
  await expect(page.getByTestId('word-new').first()).toBeVisible();
  await expect(page.getByText(/Parole nuove: [1-9]/)).toBeVisible();

  await page.getByLabel('Titolo', { exact: true }).fill('Prova lettura');
  await page.getByLabel('Fonte').fill('Test');
  await page.getByRole('button', { name: 'Salva il testo' }).click();
  await expect(page).toHaveURL(/\/immersione\/testo\//);
});

test('un file .csv riempie titolo e testo', async ({ page }) => {
  await seed(page, { lemmas: 0 });
  await page.goto('/archivio/aggiungi');
  await page.getByLabel(/Importa da file/).setInputFiles({
    name: 'Saluti.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('你好。\n再见。', 'utf-8'),
  });
  await expect(page.getByLabel('Titolo', { exact: true })).toHaveValue('Saluti');
  await page.getByLabel('Fonte').fill('Test');
  await page.getByRole('button', { name: 'Salva il testo' }).click();
  await expect(page).toHaveURL(/\/immersione\/testo\//);
});
