// Test end-to-end dello stile della vecchia app: titolo di pagina con barra di sezione e pulsante indietro quadrato.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('Statistiche e griglia HSK hanno il titolo di sezione e il pulsante indietro', async ({
  page,
}) => {
  await seed(page, { lemmas: 2 });
  await page.goto('/statistiche');
  await expect(page.locator('.shell__title')).toHaveText('Statistiche');
  await expect(page.locator('header[data-sec="stats"]')).toHaveCount(0);
  await page.goto('/archivio/hsk');
  await expect(page.locator('header[data-sec="dict"] a.page-head__back')).toBeVisible();
});
