// Test end-to-end dello stile della griglia HSK (PR O): dimensione delle caselle, stati e foglio del tocco.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('griglia HSK: Piccoli / Medi / Grandi cambiano la dimensione; il tocco apre il foglio con la fonte', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/archivio/hsk');
  await page.getByRole('button', { name: '1', exact: true }).click();
  const grid = page.locator('ul.hsk-grid').first();
  await expect(grid).toHaveClass(/hsk-grid--m/);
  await page.getByRole('button', { name: 'Grandi', exact: true }).click();
  await expect(grid).toHaveClass(/hsk-grid--l/);
  await expect(page.getByRole('button', { name: 'Grandi', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Piccoli', exact: true }).click();
  await expect(grid).toHaveClass(/hsk-grid--s/);

  const gray = page.locator('button.hsk-cell--missing').first();
  await gray.click();
  await expect(
    page.getByText('Significato in inglese (CC-CEDICT) · HSK 3.0 livello 1'),
  ).toBeVisible();
  await expect(page.getByText('Non ancora tra le tue parole.')).toBeVisible();
});
