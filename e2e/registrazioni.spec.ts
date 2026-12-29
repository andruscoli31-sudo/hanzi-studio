// Test end-to-end delle registrazioni vere: in Impostazioni ogni parola suona dal proprio file, senza la voce del telefono.
import { expect, test } from '@playwright/test';

test('le parole di prova si sentono dal loro file', async ({ page }) => {
  await page.goto('/impostazioni');
  await page.getByText('Voce, velocità, riproduzione').click();
  const trial = page.getByTestId('recording-trial');
  await expect(trial.getByRole('button')).toHaveCount(20);
  await expect(trial).toContainText('Yue Tan');
  const file = page.waitForResponse((r) => r.url().endsWith('.mp3'));
  await trial.getByRole('button', { name: '朋友' }).click();
  const response = await file;
  expect([200, 206]).toContain(response.status());
  expect(decodeURIComponent(response.url())).toContain('/voci/朋友.mp3');
  await expect(trial.getByRole('status')).toHaveCount(0);
});
