// Test end-to-end del dizionario personale: stella dei preferiti e filtro «solo preferiti».
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('la stella segna un preferito e il filtro mostra solo quelli', async ({ page }) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/archivio');
  const first = page.getByRole('button', { name: 'Aggiungi ai preferiti' }).first();
  await first.click();
  await expect(page.getByRole('button', { name: 'Togli dai preferiti' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Solo preferiti' }).click();
  await expect(
    page
      .getByRole('status')
      .first(),
  ).toBeVisible();
  await expect(page.locator('.lemma-row-wrap')).toHaveCount(1);
});
