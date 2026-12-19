// Test end-to-end dei filtri della sessione: più valori per sezione, la lista va nell'URL, il tondo ripristina tutto.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('filtri della sessione: multi-selezione per sezione e ripristino', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/allenamento/sessione');

  await page.getByRole('button', { name: /Livello HSK/ }).click();
  const hskGroup = page.getByRole('group', { name: 'Livello HSK' });
  await hskGroup.getByRole('button', { name: 'HSK 1', exact: true }).click();
  await hskGroup.getByRole('button', { name: 'HSK 2', exact: true }).click();
  await expect(page).toHaveURL(/hsk=1%2C2|hsk=1,2/);
  await expect(
    hskGroup.getByRole('button', { name: 'HSK 1', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    hskGroup.getByRole('button', { name: 'HSK 2', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: /^Stato/ }).click();
  await page
    .getByRole('group', { name: 'Stato' })
    .getByRole('button', { name: 'Consolidate' })
    .click();
  await expect(page).toHaveURL(/estato=known/);

  await page.getByRole('button', { name: 'Ripristina tutti i filtri' }).click();
  await expect(page).not.toHaveURL(/hsk=|estato=/);
  await expect(
    page.getByRole('button', { name: 'Ripristina tutti i filtri' }),
  ).toBeDisabled();
});
