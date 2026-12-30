// Test end-to-end del primo avvio: livello e parole al giorno, poi subito la prima carta; chi ha già un archivio non lo vede.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test.use({ viewport: { width: 390, height: 844 } });

test('persona nuova: due scelte e risponde alla prima carta, con il limite scelto', async ({
  page,
}) => {
  await page.goto('/');
  const start = page.getByTestId('first-run');
  // Le parole mostrate seguono il livello scelto.
  // I livelli si accendono quando il catalogo è pronto (`force` non lo aspetta da solo).
  await expect(start.getByRole('radio', { name: /HSK 2/ })).toBeEnabled();
  await start.getByRole('radio', { name: /HSK 2/ }).check({ force: true });
  await expect(start.getByRole('status').first()).toContainText('HSK 2');
  await start.getByRole('radio', { name: /HSK 1/ }).check({ force: true });
  await expect(start.getByText('朋友')).toBeVisible();
  await start.getByRole('radio', { name: /5/ }).last().check({ force: true });
  const go = page.getByRole('button', { name: 'Comincia dalla prima carta' });
  await expect(go).toBeInViewport();
  await go.click();

  // Una parola alla volta (niente accoppiamento) e una riga che spiega che cosa fare.
  await expect(page.locator('.session__progress')).toContainText('0/5');
  await expect(page.getByTestId('first-card-hint')).toBeVisible();
  await page.locator('.exercise__hanzi').click();
  await page.getByRole('button', { name: /Di nuovo/ }).click();
  await expect(page.locator('.session__progress')).toContainText('1/');
  await expect(page.getByTestId('first-card-hint')).toHaveCount(0);

  // Il primo avvio non torna.
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Continua ripasso' })).toBeVisible();
  await expect(start).toHaveCount(0);
});

test('Archivio: l’avviso «Da completare» compare solo se manca qualcosa', async ({
  page,
}) => {
  await seed(page, { lemmas: 1, examples: 1 });
  await page.goto('/archivio');
  await expect(page.getByText('1 lemma')).toBeVisible();
  await expect(page.getByTestId('to-complete')).toHaveCount(0);
  await page.goto('/bozze');
  await page.getByPlaceholder('Aggiungi una parola cinese').fill('旅行');
  await page.getByRole('button', { name: '+ Aggiungi alle Bozze' }).click();
  await expect(page.getByTestId('draft-item')).toHaveCount(1);
  await page.goto('/archivio');
  await expect(page.getByTestId('to-complete')).toContainText('1 bozza');
  await page.getByTestId('to-complete').click();
  await expect(page).toHaveURL(/\/bozze$/);
});

test('gli indirizzi di prima portano alle pagine unite', async ({ page }) => {
  await seed(page, { lemmas: 1 });
  for (const [from, to] of [
    ['/archivio/completa', /\/bozze\?vista=ai$/],
    ['/archivio/senza-livello', /\/bozze\?vista=livello$/],
    ['/archivio/leggi', /\/immersione\/nuovo$/],
    ['/contenuti', /\/brain\?vista=contenuti$/],
    ['/brain/importa', /\/brain$/],
    ['/statistiche/approfondimento', /\/statistiche$/],
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  }
});
