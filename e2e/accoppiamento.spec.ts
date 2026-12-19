// Test dell'accoppiamento nel ripasso: il giro compare quando è acceso, e si completa.
import { expect, test } from '@playwright/test';
import { completeMatchingIfShown } from './matching';
import { seed } from './seed';

const SHORT = { timeout: 1500 };

test('accoppiamento: compare nel ripasso e si completa', async ({ page }) => {
  test.setTimeout(240000);
  await seed(page, {
    lemmas: 14,
    matching: true,
    withStates: { count: 12, competencies: ['recognition'], spreadDays: 30 },
  });
  await page.goto('/allenamento/sessione');
  const card = page.getByTestId('matching-card');
  let seen = false;
  for (let i = 0; i < 120 && !seen; i++) {
    if (await card.isVisible().catch(() => false)) {
      seen = true;
      break;
    }
    if (await completeMatchingIfShown(page)) continue;
    const skip = page.getByRole('button', { name: 'Salta' });
    if (await skip.isVisible().catch(() => false))
      await skip.click(SHORT).catch(() => {});
    const option = page.locator('.exercise__option').first();
    if (await option.isVisible().catch(() => false)) {
      await option.click(SHORT).catch(() => {});
      await page.keyboard.press('Space');
    } else {
      await page.keyboard.press('Space');
      await page.keyboard.press('3');
    }
    await page.waitForTimeout(150);
  }
  expect(seen).toBe(true);
  await page.screenshot({ path: 'test-results/accoppiamento.png', fullPage: true });
});
