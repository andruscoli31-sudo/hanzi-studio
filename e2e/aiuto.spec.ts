// Test end-to-end di «Aiuto e feedback»: controllo rapido, soluzioni, email con i dati tecnici, indirizzo da copiare, errore di una pagina.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test.use({
  viewport: { width: 390, height: 844 },
  permissions: ['clipboard-read', 'clipboard-write'],
});

test('dalle Impostazioni all’aiuto: controllo rapido, soluzioni e domande', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/impostazioni');
  await page.getByRole('link', { name: /Aiuto e feedback/ }).click();
  const check = page.getByTestId('quick-check');
  await expect(check.locator('[data-check="memory"]')).toHaveAttribute(
    'data-state',
    'ok',
  );
  await expect(check.locator('[data-check="copy"]')).toHaveAttribute(
    'data-state',
    'warn',
  );
  await page.getByRole('link', { name: /Risolvi un problema/ }).click();
  await page.getByText('Ho troppe carte o troppe parole nuove').click();
  await expect(page.getByText(/con 0 non ne arrivano più/)).toBeVisible();
  await page.goto('/aiuto/domande');
  await page.getByText('Dove sono i miei dati?').click();
  await expect(page.getByText(/dentro il browser/)).toBeVisible();
});

test('segnalare una parola: email con oggetto, dati visibili e indirizzo da copiare', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/aiuto/problema?parola=%E6%9C%8B%E5%8F%8B');
  const href = await page
    .getByRole('link', { name: 'Scrivi l’email' })
    .getAttribute('href');
  const mail = new URL(href!);
  expect(mail.pathname).toBe('brusbrus.studio@gmail.com');
  expect(mail.searchParams.get('subject')).toBe('[Hanzi Studio - Problema]');
  expect(mail.searchParams.get('body')).toContain('Parola: 朋友');
  await expect(page.getByTestId('support-data')).toContainText('Versione dell’app');
  await page.getByRole('button', { name: 'Copia' }).click();
  await expect(page.getByText('Indirizzo copiato.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'brusbrus.studio@gmail.com',
  );
  await page.goto('/aiuto/inesistente');
  await expect(page).toHaveURL(/\/aiuto$/);
});

test('se una pagina si rompe si può ricaricare o scrivere, senza dati dell’archivio', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  // Guasto simulato: il browser si rifiuta di formattare le date nella scheda della parola.
  await page.goto('/archivio');
  await page.evaluate(() => {
    Date.prototype.toLocaleString = () => {
      throw new Error('guasto di prova');
    };
  });
  await page.locator('a[href*="/archivio/lemma/"]').first().click();
  const crash = page.getByRole('alert');
  await expect(crash).toContainText('Qualcosa si è rotto');
  const href = await crash
    .getByRole('link', { name: 'Segnala un problema' })
    .getAttribute('href');
  expect(decodeURIComponent(href!)).toContain('guasto di prova');
  // La navigazione resta e porta fuori dall'errore.
  await page
    .getByRole('navigation', { name: 'Navigazione principale' })
    .getByRole('link', { name: 'Allenamento' })
    .click();
  await expect(crash).toHaveCount(0);
});
