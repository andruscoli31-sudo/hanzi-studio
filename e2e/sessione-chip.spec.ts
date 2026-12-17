// Test end-to-end dei filtri a chip della sessione (PR L3): il chip cambia l'URL, resta attivo, e il filtro di livello è rispettato.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('chip della sessione: livello HSK e stato, nell’URL e con lo stato attivo', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/allenamento/sessione');
  const hsk1 = page.getByRole('button', { name: 'HSK 1', exact: true });
  await expect(hsk1).toHaveAttribute('aria-pressed', 'false');
  await hsk1.click();
  await expect(page).toHaveURL(/hsk=1/);
  await expect(hsk1).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Tutti', exact: true }).first().click();
  await expect(page).not.toHaveURL(/hsk=/);
  await expect(page.getByRole('button', { name: 'Consolidate' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await page.getByRole('button', { name: 'Consolidate' }).click();
  await expect(page).toHaveURL(/estato=known/);
});
