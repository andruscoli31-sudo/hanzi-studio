// Test end-to-end della vista Andamento di Statistiche (PR P1): due schede, 13 riquadri nell'ordine della vecchia app, riga di riepilogo.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('Statistiche: schede Andamento e Parole HSK; 13 riquadri in ordine; riga di riepilogo', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/statistiche');
  const andamento = page.getByRole('button', { name: 'Andamento', exact: true });
  const hsk = page.getByRole('button', { name: 'Parole HSK' });
  await expect(andamento).toHaveAttribute('aria-pressed', 'true');
  await expect(hsk).toHaveAttribute('aria-pressed', 'false');
  // Il riquadro «Scrittura e toni» non c'è più: solo due schede.
  await expect(page.getByRole('button', { name: /Scrittura e toni/ })).toHaveCount(0);

  const tiles = page.locator('ul.stat-tiles[aria-label="Riepilogo in riquadri"] > li');
  await expect(tiles).toHaveCount(13);
  const keys = await tiles.evaluateAll((els) =>
    els.map((e) => e.getAttribute('data-tile')),
  );
  expect(keys).toEqual([
    'total',
    'new',
    'learning',
    'known',
    'overdue',
    'toRecover',
    'srsCorrect',
    'exerciseCorrect',
    'forgotten',
    'learned7',
    'learned30',
    'streak',
    'skipped',
  ]);
  await expect(page.locator('li[data-tile="total"]')).toContainText('3');
  await expect(page.locator('li[data-tile="skipped"]')).toContainText('–');
  await expect(page.getByTestId('stats-summary-line')).toContainText(
    'Tempo di studio (ultimi 7 giorni): 0 min',
  );

  // Grafici: ripassi per giorno, ritenzione, ripasso infinito, avanzamento HSK, stati, consolidate.
  await page.getByRole('button', { name: 'Andamento', exact: true }).click();
  for (const title of [
    'Ripassi per giorno',
    'Ritenzione per competenza',
    'Ripasso infinito',
    'Avanzamento HSK',
    'Parole per stato',
    'Parole consolidate nel tempo',
  ]) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }
  await expect(page.getByRole('img', { name: /Ripassi per giorno/ })).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Ritenzione per competenza' }),
  ).toBeVisible();
  await expect(page.locator('.hbars__row').first()).toBeVisible();

  await hsk.click();
  await expect(hsk).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('ul.stat-tiles')).toHaveCount(0);
  await expect(page.getByTestId('hsk-1')).toBeVisible();
});
