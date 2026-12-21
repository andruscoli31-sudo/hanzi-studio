// Test end-to-end dell'interruttore chiaro/scuro nell'intestazione: cambia il tema e lo ricorda al ricaricamento.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('interruttore chiaro/scuro accanto a Pinyin: cambia il tema e lo ricorda', async ({
  page,
}) => {
  await seed(page, { lemmas: 0 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Passa alla modalità scura' });
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(
    page.getByRole('button', { name: 'Passa alla modalità chiara' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Passa alla modalità chiara' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
