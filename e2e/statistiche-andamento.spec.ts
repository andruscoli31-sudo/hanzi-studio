// Test end-to-end della sintesi di Statistiche: quattro numeri e un grafico; il resto è chiuso e si apre un gruppo alla volta.
import { expect, test } from '@playwright/test';
import { seed } from './seed';
import { openFold } from './statistiche-aiuto';

test('Statistiche: la sintesi sta in una schermata, i gruppi si aprono a richiesta', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, { lemmas: 3 });
  await page.goto('/statistiche');
  const keys = (name: string) =>
    page
      .getByRole('list', { name, exact: true })
      .getByRole('listitem')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-tile')));
  await expect(page.locator('li[data-tile="overdue"]')).toBeVisible();
  expect(await keys('Riepilogo in riquadri')).toEqual([
    'overdue',
    'toRecover',
    'srsCorrect',
    'learned7',
  ]);
  await expect(page.getByRole('img', { name: /Ripassi per giorno/ })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.locator('.stats-fold')).toHaveCount(6);
  await expect(page.locator('.stats-fold__body')).toHaveCount(0);

  await openFold(page, 'Parole');
  expect(await keys('Parole')).toEqual([
    'total',
    'new',
    'learning',
    'known',
    'forgotten',
    'learned30',
  ]);
  for (const title of ['Errori ricorrenti', 'Parole consolidate nel tempo'])
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await openFold(page, 'Livelli HSK');
  await expect(page.getByTestId('hsk-1')).toBeVisible();
});
