// Test end-to-end dei riquadri di Statistiche e dell'elenco filtrabile per livello HSK.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('i riquadri aprono l elenco delle parole; la scheda HSK apre l elenco filtrabile', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/statistiche');
  await page.getByRole('button', { name: 'Parole HSK' }).click();

  await page.getByRole('button', { name: 'Da iniziare' }).click();
  await expect(page.getByTestId('box-words')).toBeVisible();
  await expect(page.getByTestId('box-words').locator('li')).toHaveCount(3);

  await page.getByTestId('hsk-1').getByRole('button').click();
  await expect(page.getByTestId('hsk-words').locator('li')).toHaveCount(1);
  const filter = page.getByRole('searchbox', {
    name: 'Filtra per parola, pinyin o significato',
  });
  await filter.fill('zzzz-nessuna');
  await expect(page.getByText('Nessuna parola corrisponde.')).toBeVisible();
});
