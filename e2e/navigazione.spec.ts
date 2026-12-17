// Test end-to-end della barra in basso: cinque voci nell'ordine giusto e ognuna porta alla sua sezione.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('la barra in basso ha cinque voci in ordine e ognuna apre la sua sezione', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  const nav = page.getByRole('navigation', { name: 'Navigazione principale' });
  const links = nav.getByRole('link');
  await expect(links).toHaveText([
    'Allenamento',
    'Home',
    'Bozze',
    'Archivio',
    'Statistiche',
  ]);

  await nav.getByRole('link', { name: 'Allenamento' }).click();
  await expect(page).toHaveURL(/\/allenamento$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Allenamento' }),
  ).toBeVisible();

  await nav.getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Buon/);

  await nav.getByRole('link', { name: 'Bozze' }).click();
  await expect(page).toHaveURL(/\/bozze$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bozze' })).toBeVisible();

  await nav.getByRole('link', { name: 'Archivio' }).click();
  await expect(page).toHaveURL(/\/archivio$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Archivio' })).toBeVisible();

  await nav.getByRole('link', { name: 'Statistiche' }).click();
  await expect(page).toHaveURL(/\/statistiche$/);
});

test("dentro Allenamento si arriva all'immersione, e il percorso vecchio resta aperto", async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/allenamento');
  await page.getByRole('link', { name: "Apri l'immersione" }).click();
  await expect(page).toHaveURL(/\/immersione/);
  await page.goto('/archivio/bozze');
  await expect(page.getByRole('heading', { level: 1, name: 'Bozze' })).toBeVisible();
});
