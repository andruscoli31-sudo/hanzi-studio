// Test end-to-end dei profili di studio: un profilo si applica, cambiare un valore lo rende «Personalizzato».
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('applicare un profilo lo rende attivo; cambiare un valore lo rende personalizzato', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/impostazioni');
  await page.getByTestId('profile-relaxed').click();
  await expect(page.getByTestId('profile-current')).toHaveText('Rilassato');
  await expect(page.getByTestId('profile-relaxed')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByLabel('Nuovi lemmi al giorno').fill('7');
  await expect(page.getByTestId('profile-current')).toHaveText('Personalizzato');
});
