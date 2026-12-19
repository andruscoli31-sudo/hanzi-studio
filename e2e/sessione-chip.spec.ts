// Test end-to-end dei filtri della sessione: le pillole aprono le sottoopzioni, il filtro cambia l'URL e resta attivo.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('filtri della sessione: livello HSK e stato, nell’URL e con lo stato attivo', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/allenamento/sessione');
  const hskPill = page.getByRole('button', { name: /Livello HSK/ });
  await hskPill.click();
  const hskGroup = page.getByRole('group', { name: 'Livello HSK' });
  const hsk1 = hskGroup.getByRole('button', { name: 'HSK 1', exact: true });
  await expect(hsk1).toHaveAttribute('aria-pressed', 'false');
  await hsk1.click();
  await expect(page).toHaveURL(/hsk=1/);

  await page.getByRole('button', { name: /Livello HSK/ }).click();
  const hskTutti = page
    .getByRole('group', { name: 'Livello HSK' })
    .getByRole('button', { name: 'Tutti', exact: true });
  await hskTutti.click();
  await expect(page).not.toHaveURL(/hsk=/);

  await page.getByRole('button', { name: /^Stato/ }).click();
  const consolidate = page
    .getByRole('group', { name: 'Stato' })
    .getByRole('button', { name: 'Consolidate' });
  await consolidate.click();
  await expect(page).toHaveURL(/estato=known/);
});
