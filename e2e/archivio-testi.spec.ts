// Test end-to-end di Aggiungi e Leggi un testo: evidenziazione delle parole nuove e salvataggio come testo.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('Leggi un testo evidenzia le parole non in archivio e salva il testo', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/archivio/leggi');
  await page.getByLabel(/^Testo/).fill('今天我很高兴。');
  await page.getByRole('button', { name: 'Controlla il testo' }).click();
  await expect(page.getByTestId('read-text')).toBeVisible();
  await expect(page.getByTestId('word-new').first()).toBeVisible();
  await expect(page.getByText(/Parole nuove: [1-9]/)).toBeVisible();

  await page.getByLabel('Titolo').fill('Prova lettura');
  await page.getByLabel('Fonte').fill('Test');
  await page.getByRole('button', { name: 'Salva testo' }).click();
  await expect(page).toHaveURL(/\/immersione\/testo\//);
});

test('Aggiungi salva un testo incollato con il titolo scelto', async ({ page }) => {
  await seed(page, { lemmas: 0 });
  await page.goto('/archivio/aggiungi');
  await page.getByLabel('Titolo (facoltativo, altrimenti dal file)').fill('Prova');
  await page.getByLabel(/^Testo/).fill('你好。');
  await page.getByLabel('Fonte').fill('Test');
  await page.getByRole('button', { name: 'Salva come testo' }).click();
  await expect(page).toHaveURL(/\/immersione\/testo\//);
});
