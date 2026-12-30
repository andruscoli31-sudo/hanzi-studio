// «Elimina tutto»: l'attesa blocca, servono tre conferme e la parola; poi l'app riparte dal primo avvio.
import { expect, test } from '@playwright/test';
import { growMascot } from './pond';
import { seed } from './seed';

test.use({ viewport: { width: 390, height: 844 } });

test('trenta secondi di lettura, conferme, parola: poi l’app è vuota', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, { lemmas: 12 });
  await growMascot(page, { forms: ['fry', 'carp'], coins: 200 });
  await page.clock.install();
  await page.goto('/impostazioni');
  await page.getByRole('link', { name: 'Elimina tutto…' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fermati');
  const losses = page.getByTestId('erase-losses');
  await expect(losses).toContainText('12');
  await expect(losses).toContainText('Xiǎolǐ (Carpa)');
  await expect(page.getByTestId('erase-online')).toContainText(
    'nessun salvataggio online',
  );

  // Durante l'attesa anche con tutte le conferme non si può eliminare.
  for (const box of await page.getByRole('checkbox').all()) await box.check();
  const word = page.getByLabel('Per confermare scrivi ELIMINA');
  await expect(word).toBeDisabled();
  await expect(page.getByRole('button', { name: /Bloccato ancora/ })).toBeDisabled();
  await page.clock.runFor(20_000);
  await expect(word).toBeDisabled();
  await page.clock.runFor(11_000);
  await expect(page.getByTestId('erase-timer')).toContainText('Tempo di lettura finito');

  const go = page.getByRole('button', { name: 'Elimina tutto per sempre' });
  await expect(go).toBeDisabled();
  await word.fill('elimin');
  await expect(go).toBeDisabled();
  await word.fill('elimina');
  await page.getByRole('checkbox').first().uncheck();
  await expect(go).toBeDisabled();
  await page.getByRole('checkbox').first().check();
  await go.click();

  await expect(
    page.getByRole('button', { name: /Comincia dalla prima carta/ }),
  ).toBeVisible();
  await page.goto('/archivio');
  await expect(page.getByText(/L'archivio è vuoto/)).toBeVisible();
});

test('si può tornare indietro e scaricare una copia', async ({ page }) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/impostazioni/elimina-tutto');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Scarica una copia adesso' }).click();
  expect((await download).suggestedFilename()).toMatch(
    /^hanzi-studio_con-audio_.*\.json$/,
  );
  await expect(page.getByText(/Copia scaricata/)).toBeVisible();
  await page.getByRole('link', { name: 'No, torna indietro' }).click();
  await expect(page).toHaveURL(/\/impostazioni$/);
  await page.goto('/archivio');
  await expect(page.getByText('significato 0')).toBeVisible();
});
