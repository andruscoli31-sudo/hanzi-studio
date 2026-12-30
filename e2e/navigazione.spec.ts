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
    'Home',
    'Allenamento',
    'Immersione',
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

  await nav.getByRole('link', { name: 'Immersione' }).click();
  await expect(page).toHaveURL(/\/immersione$/);
  await expect(page.getByRole('link', { name: 'Testi pronti' })).toBeVisible();

  await nav.getByRole('link', { name: 'Archivio' }).click();
  await expect(page).toHaveURL(/\/archivio$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Archivio' })).toBeVisible();

  await nav.getByRole('link', { name: 'Statistiche' }).click();
  await expect(page).toHaveURL(/\/statistiche$/);
});

test('le Bozze si aprono anche dal percorso di prima', async ({ page }) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/archivio/bozze');
  await expect(page.getByRole('heading', { level: 1, name: 'Bozze' })).toBeVisible();
});
