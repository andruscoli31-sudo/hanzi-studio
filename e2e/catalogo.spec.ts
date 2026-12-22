// Test end-to-end del catalogo di partenza (dati sintetici): griglia HSK, completamento delle bozze, scelta delle schede di grammatica.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('griglia HSK: una parola del catalogo entra già completa, con la sua frase', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/archivio/hsk');
  await page.getByRole('button', { name: '1', exact: true }).click();
  await page.locator('button.hsk-cell--missing[aria-label^="朋友:"]').click();
  await expect(page.getByRole('dialog')).toContainText('amic');
  await page.getByRole('button', { name: 'Studia', exact: true }).click();
  await expect(page.getByTestId('hsk-message')).toContainText('del catalogo');
  await page.locator('[data-state="added"][aria-label^="朋友:"]').click();
  await expect(page.getByText('她是我的朋友。').first()).toBeVisible();
  await page.goto('/bozze');
  await expect(page.getByTestId('draft-item')).toHaveCount(0);
});

test('Bozze: «Completa dal catalogo» mostra l’anteprima e poi riempie la parola', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/bozze');
  await page.getByPlaceholder('Aggiungi una parola cinese').fill('旅行');
  await page.getByRole('button', { name: '+ Aggiungi alle Bozze' }).click();
  await expect(page.getByTestId('draft-item')).toHaveCount(1);
  const box = page.getByTestId('catalog-completion');
  await box.getByRole('button', { name: 'Guarda cosa si può completare' }).click();
  await expect(box).toContainText('viaggiare');
  await expect(page.getByTestId('draft-item')).toHaveCount(1);
  await box.getByRole('button', { name: 'Completa 1 parola' }).click();
  await expect(box.getByRole('status')).toContainText('1 parola completata');
  await expect(page.getByTestId('draft-item')).toHaveCount(0);
});

test('grammatica: una scheda nuova entra in coda solo se la aggiungi allo studio', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  const queue = page.getByTestId('grammar-queue').getByRole('listitem');
  await page.goto('/allenamento/grammatica');
  await expect(queue).toHaveCount(12);
  await page.goto('/archivio/grammatica/gram-ma-domanda');
  await page.getByRole('button', { name: 'Aggiungi allo studio' }).click();
  await expect(page.getByRole('button', { name: 'Togli dallo studio' })).toBeVisible();
  await page.goto('/allenamento/grammatica');
  await expect(queue).toHaveCount(13);
});
