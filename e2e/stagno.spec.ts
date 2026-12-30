// Lo stagno: la leggenda una volta sola, il regalo, il primo oggetto, la stirpe e l'interruttore nelle Impostazioni.
import { expect, test } from '@playwright/test';
import { growMascot, pondOn } from './pond';
import { seed } from './seed';

test.use({ viewport: { width: 390, height: 844 } });
test.beforeEach(({ page }) => pondOn(page));

test('leggenda, traguardo, cento monete e il primo oggetto', async ({ page }) => {
  await seed(page, { legend: true, lemmas: 5 });
  const legend = page.getByTestId('legend');
  await expect(legend.getByRole('heading', { name: 'La Porta del Drago' })).toBeVisible();
  await legend.getByRole('button', { name: 'Avanti' }).click();
  await legend.getByLabel('Come si chiama?').fill('Meimei');
  await legend.getByRole('button', { name: 'Avanti' }).click();
  await legend.getByRole('radio', { name: /HSK 2/ }).check();
  await legend.getByRole('button', { name: 'Avanti' }).click();
  await legend.getByRole('button', { name: 'Prendi le monete' }).click();
  await expect(legend).toHaveCount(0);

  await page.goto('/stagno');
  await expect(page.getByRole('heading', { name: 'Meimei' })).toBeVisible();
  await expect(page.locator('.carp-target')).toHaveText('HSK 2');
  await expect(page.getByTestId('balance')).toContainText('100');
  // Toccandola, risponde.
  await page.getByRole('button', { name: 'Saluta Meimei' }).click();
  await expect(page.getByTestId('mascot-says')).toBeVisible();

  await page.getByRole('link', { name: 'Negozio', exact: true }).click();
  await page.getByRole('button', { name: /Occhiali d’oro/ }).click();
  await expect(page.getByTestId('coins-missing')).toHaveText('Ti mancano 200 monete.');
  await page.getByRole('button', { name: /Cappello di bambù/ }).click();
  await page.getByRole('button', { name: /^Compra/ }).click();
  await page.getByRole('button', { name: /Sì, compra/ }).click();
  await expect(page.getByTestId('balance')).toContainText('20');
  await expect(page.getByRole('button', { name: /Cappello di bambù/ })).toContainText(
    'In uso',
  );

  // Resta addosso dopo una ricarica, e la leggenda si rivede senza un secondo regalo.
  await page.goto('/stagno');
  await expect(
    page.locator('.live-mascot img[src*="cappello_bambu_avannotto"]'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'La leggenda' }).click();
  for (let i = 0; i < 3; i++)
    await legend.getByRole('button', { name: 'Avanti' }).click();
  await expect(legend.getByText('Regalo di benvenuto')).toHaveCount(0);
  await legend.getByRole('button', { name: 'Fine' }).click();
  await page.getByRole('link', { name: 'Borsellino', exact: true }).click();
  await expect(page.locator('.purse__moves li')).toHaveCount(2);
  await expect(page.getByTestId('purse-balance')).toContainText('20');
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(legend).toHaveCount(0);
});

test('saltando la leggenda arrivano lo stesso traguardo e regalo', async ({ page }) => {
  await seed(page, { legend: true, lemmas: 5 });
  await page.getByTestId('legend').getByRole('button', { name: 'Salta' }).click();
  // La leggenda si chiude quando la carpa è salvata: prima non si lascia la pagina.
  await expect(page.getByTestId('legend')).toHaveCount(0);
  await page.goto('/stagno');
  await expect(page.locator('.carp-target')).toHaveText('HSK 1');
  await expect(page.getByTestId('balance')).toContainText('100');
  await page.getByRole('button', { name: 'Cambia traguardo' }).click();
  await page.getByRole('radio', { name: /HSK 3/ }).click();
  await page.getByRole('button', { name: 'Salva' }).click();
  await expect(page.locator('.carp-target')).toHaveText('HSK 3');
});

test('da drago: i premi, un avannotto nuovo e la stirpe', async ({ page }) => {
  await seed(page, { legend: true, lemmas: 5 });
  await page.getByTestId('legend').getByRole('button', { name: 'Salta' }).click();
  // La leggenda si chiude quando la carpa è salvata: prima non si lascia la pagina.
  await expect(page.getByTestId('legend')).toHaveCount(0);
  await growMascot(page, { forms: ['fry', 'carp', 'whiskered', 'dragon'], name: 'Long' });
  await page.goto('/stagno?vista=negozio');
  await page.getByRole('button', { name: /Porta del Drago/ }).click();
  await page.getByRole('button', { name: 'Metti nello stagno' }).click();
  await page.getByRole('link', { name: 'Carpa', exact: true }).click();
  await expect(page.locator('[data-decor="porta_drago"]')).toBeVisible();

  await page.getByRole('button', { name: 'Scegli la nuova porta' }).click();
  await page.getByRole('radio', { name: /HSK 2/ }).click();
  await page.getByLabel('Nome dell’avannotto').fill('Xiaolong');
  await page.getByRole('button', { name: 'Fai nascere l’avannotto' }).click();
  await expect(page.getByRole('heading', { name: 'Xiaolong' })).toBeVisible();
  await expect(page.locator('.pond-scene__elder')).toHaveCount(1);
  await page.getByRole('link', { name: 'Stirpe', exact: true }).click();
  await expect(page.locator('.line-view__elders')).toContainText('Long');
  await page.getByRole('button', { name: 'Rivedi: Long' }).click();
  await expect(page.getByTestId('ceremony')).toContainText('ha saltato la Porta');
  await page.getByRole('button', { name: 'Continua' }).click();
  await expect(page.getByTestId('ceremony')).toHaveCount(0);
});

test('con «Mascotte e monete» spenta lo stagno non c’è', async ({ page }) => {
  await seed(page, {
    legend: true,
    lemmas: 5,
    settings: { 'ui.settings.mascot': false },
  });
  await page.goto('/stagno');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('day-goals')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('legend')).toHaveCount(0);
});

test('nebbia, riflessi e bambù si muovono solo se le animazioni sono accese', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  const moving = () =>
    page
      .locator('.pond-scene')
      .first()
      .evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .map((a) => (a as CSSAnimation).animationName)
          .filter((n) => ['pond-mist', 'pond-ripple', 'pond-frond'].includes(n))
          .sort(),
      );
  await page.goto('/stagno');
  await expect(page.locator('.pond-scene__frond')).toHaveCount(2);
  expect(await moving()).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect
    .poll(moving)
    .toEqual(['pond-frond', 'pond-frond', 'pond-mist', 'pond-ripple']);
});
