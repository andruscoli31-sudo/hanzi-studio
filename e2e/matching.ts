// Passaggio comune dei test: se compare un giro di accoppiamento, abbina tutte le coppie, controlla e prosegue.
import type { Page } from '@playwright/test';

/** Restituisce true se ha completato un giro di accoppiamento. */
export async function completeMatchingIfShown(page: Page): Promise<boolean> {
  const card = page.getByTestId('matching-card');
  if (!(await card.isVisible().catch(() => false))) return false;
  const lefts = page.locator('.matching__col').first().locator('button');
  const count = await lefts.count();
  for (let i = 0; i < count; i++) {
    await lefts.nth(i).click();
    await page
      .locator('.matching__item--answer:not(.matching__item--paired)')
      .first()
      .click();
  }
  await page.getByRole('button', { name: 'Controlla' }).click();
  await page.getByRole('button', { name: 'Continua' }).click();
  return true;
}
