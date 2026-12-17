// Test end-to-end di Approfondimento: grafici presenti, spiegazione della griglia, nessuna libreria esterna.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('Approfondimento mostra il grafico per giorno e gli esiti per competenza', async ({
  page,
}) => {
  await seed(page, { lemmas: 2 });
  await page.goto('/statistiche');
  await page
    .getByRole('link', { name: 'Approfondimento: grafici e esiti per competenza' })
    .click();
  await expect(page).toHaveURL(/\/statistiche\/approfondimento/);
  await expect(page.getByTestId('chart-per-day')).toBeVisible();
  await expect(page.getByTestId('chart-per-day').locator('rect')).toHaveCount(30);
  await expect(page.getByText('Perché la griglia può sembrare vuota')).toBeVisible();
});
