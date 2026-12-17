// Test end-to-end del foglio della parola (PR N): pressione prolungata in sessione, pulsanti, preferita, archivia.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('pressione prolungata sulla carta apre il foglio; preferita e archivia dalla sessione', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/allenamento/sessione');
  const card = page.locator('.session__card');
  await expect(card).toBeVisible();
  const box = (await card.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  // Un tocco breve non apre il foglio: gira la carta.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Pressione ferma: il foglio si apre.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'Modifica' })).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'Approfondisci' })).toBeVisible();
  // Ripasso per versione: parola non ancora studiata; note vuote.
  await expect(
    sheet.getByRole('heading', { name: 'Ripasso per versione' }),
  ).toBeVisible();
  await expect(sheet.getByText('non ancora studiata').first()).toBeVisible();
  await expect(sheet.getByText('Nessuna nota.')).toBeVisible();

  // Preferita: il pulsante si segna come attivo.
  await sheet.getByRole('button', { name: 'Preferita', exact: true }).click();
  await expect(sheet.getByRole('button', { name: 'Preferita ✓' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Archivia: il foglio si chiude e la sessione prosegue.
  await sheet.getByRole('button', { name: 'Archivia' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(card).toBeVisible();
});
