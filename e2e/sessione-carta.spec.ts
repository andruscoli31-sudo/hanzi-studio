// Test end-to-end della carta della sessione (PR L2): X quadrata e avanzamento in alto, azioni sotto la carta, preferita.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('sessione: X in alto a sinistra, avanzamento a destra, azioni sotto la carta, preferita e annulla', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/allenamento/sessione');
  const close = page.getByRole('link', { name: 'Chiudi la sessione' });
  await expect(close).toBeVisible();
  await expect(page.locator('.session__top .session__progress')).toContainText('0/');

  const actions = page.getByTestId('session-actions');
  await expect(actions.getByRole('button', { name: 'Gira' })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Salta' })).toBeVisible();
  await expect(actions.getByRole('link', { name: 'Scheda' })).toBeVisible();
  await expect(actions.getByRole('link', { name: 'Nota' })).toBeVisible();
  await expect(actions.getByRole('link', { name: 'Approfondisci' })).toBeVisible();

  const fav = actions.getByRole('button', { name: 'Preferita' });
  await expect(fav).toHaveAttribute('aria-pressed', 'false');
  await fav.click();
  await expect(fav).toHaveAttribute('aria-pressed', 'true');

  await close.click();
  await expect(page).toHaveURL(/\/allenamento$/);
});
