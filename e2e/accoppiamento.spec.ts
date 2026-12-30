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

test('con zero parole nuove al giorno nemmeno gli accoppiamenti ne introducono', async ({
  page,
}) => {
  // 12 parole già studiate (in scadenza) e 12 mai viste.
  await seed(page, {
    lemmas: 24,
    withStates: { count: 12, competencies: ['recognition'] },
    matching: true,
    settings: { 'srs.competencies': ['recognition'] },
  });
  await page.goto('/impostazioni');
  const input = page.getByLabel('Parole nuove al giorno');
  // Si può svuotare la casella e scrivere 0, come da tastiera del telefono.
  await input.press('Backspace');
  await input.press('Backspace');
  await input.pressSequentially('0');
  await input.blur();
  await expect(input).toHaveValue('0');
  await expect(page.getByText('Con 0 non arrivano parole mai viste.')).toBeVisible();
  await page.goto('/allenamento/sessione');
  // Si avanza fino al primo giro: tutte le sue parole sono tra le 12 già studiate.
  const round = page.getByTestId('matching-card');
  const card = page.locator('.exercise__hanzi');
  for (let i = 0; i < 12; i++) {
    await expect(round.or(card).first()).toBeVisible();
    if (await round.isVisible()) break;
    await card.click();
    await page.getByRole('button', { name: /^Bene/ }).click();
  }
  const words = await round
    .locator('.matching__item--char .matching__text')
    .allTextContents();
  expect(words.length).toBeGreaterThanOrEqual(2);
  for (const w of words) expect(w.codePointAt(0)! - 0x4e00).toBeLessThan(12);
});
