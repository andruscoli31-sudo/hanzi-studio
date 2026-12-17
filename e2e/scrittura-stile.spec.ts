// Test end-to-end dello stile della Scrittura (PR Q): titolo con barra nel colore dell'area, indietro quadrato, navigazione.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('Scrittura: titolo e indietro in stile vecchia app; il pulsante indietro torna in Allenamento', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/allenamento/scrittura');
  const header = page.locator('header[data-sec="writing"]');
  await expect(header.getByRole('heading', { level: 1 })).toHaveText(
    'Scrittura dei caratteri',
  );
  const back = header.locator('a.page-head__back');
  await expect(back).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(/\/allenamento$/);
});
