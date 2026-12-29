// Test end-to-end dei punti: arrivano rispondendo, si annullano, si vedono in Home e si nascondono.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test.use({ viewport: { width: 390, height: 844 } });

test('punti: risposta, annullamento, fine sessione, obiettivo e nascondi', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 2,
    withStates: { count: 2, competencies: ['recognition'] },
    settings: { 'srs.competencies': ['recognition'] },
  });
  await page.goto('/');
  await expect(page.getByTestId('home-points')).toHaveAttribute('data-points', '0');
  await page.goto('/allenamento/sessione');
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('.session__progress')).toContainText(`${i}/2`);
    await page.locator('.exercise__hanzi').click();
    await page.getByRole('button', { name: /^Bene/ }).click();
  }
  await expect(page.getByTestId('session-points')).toHaveText('+2');
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.locator('.session__progress')).toContainText('1/2');
  await page.goto('/');
  await expect(page.getByTestId('home-points')).toHaveAttribute('data-points', '1');

  await page.getByTestId('home-points').click();
  await expect(page.getByTestId('points-today')).toHaveText('1');
  await expect(page.getByTestId('points-rows')).toContainText('Riconoscimento');
  await page.getByRole('button', { name: 'Alza l’obiettivo' }).click();
  await expect(page.getByTestId('points-goal')).toHaveText('110');

  await page.goto('/impostazioni');
  await page.getByLabel('Mostra punti e dinastie').uncheck({ force: true });
  await page.goto('/');
  await expect(page.getByTestId('due-total')).toBeVisible();
  await expect(page.getByTestId('home-points')).toHaveCount(0);
});
