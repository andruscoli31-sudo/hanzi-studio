// Test end-to-end dei punti: arrivano rispondendo, si annullano, si vedono in Home e si nascondono.
import { expect, test } from '@playwright/test';
import { settingSaved } from './saved';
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
  await expect(page.getByTestId('dynasty-poster')).toHaveAttribute(
    'data-dynasty',
    'shang',
  );
  await page.getByRole('link', { name: 'Come si fanno i punti' }).click();
  await expect(page.getByTestId('points-today')).toHaveText('1');
  await expect(page.getByTestId('points-rows')).toContainText('Riconoscimento');
  await page.getByRole('button', { name: 'Alza l’obiettivo' }).click();
  await expect(page.getByTestId('points-goal')).toHaveText('110');

  await page.goto('/impostazioni');
  await page.getByLabel('Mostra punti e dinastie').uncheck({ force: true });
  await settingSaved(page, 'srs.points.show', false);
  await page.goto('/');
  await expect(page.getByTestId('day-goals')).toBeVisible();
  await expect(page.getByTestId('home-points')).toHaveCount(0);
});

test('dinastie: si sale con i punti, la scheda si apre e la collezione resta', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 4,
    withStates: { count: 4, competencies: ['recall'] },
    settings: { 'srs.competencies': ['recall'], 'srs.points.goal': 20 },
  });
  await page.goto('/allenamento/sessione');
  for (let i = 0; i < 4; i++) {
    await expect(page.locator('.session__progress')).toContainText(`${i}/4`);
    await page.locator('.exercise__prompt, .exercise__meaning').first().click();
    await page.getByRole('button', { name: /^Bene/ }).click();
  }
  // 8 punti su 20: dagli Shang ai Qin.
  await expect(page.getByTestId('dynasty-reached')).toContainText('秦 Qín');
  await page.getByRole('link', { name: 'Leggi la scheda' }).click();
  const sheet = page.getByRole('dialog', { name: '秦 Qín' });
  await expect(sheet).toContainText('221–206 a.C.');
  await expect(sheet).toContainText('Raggiunta 1 volta');
  await sheet.getByRole('button', { name: 'Chiudi la scheda' }).click();
  await expect(page).toHaveURL(/dinastie$/);
  await expect(page.getByTestId('challenge')).toHaveCount(3);
  await page.getByTestId('dynasty-tang').click();
  await expect(page.getByRole('dialog')).toContainText('servono 20 punti');
  await page.keyboard.press('Escape');

  // Il giorno dopo si riparte dagli Shang, ma ciò che si è raggiunto resta.
  await page.clock.install({ time: new Date(Date.now() + 86_400_000) });
  await page.goto('/dinastie');
  await expect(page.getByTestId('dynasty-poster')).toHaveAttribute(
    'data-dynasty',
    'shang',
  );
  await expect(page.getByTestId('dynasty-qin')).toContainText('1×');
  await expect(page.getByTestId('dynasty-best')).toContainText('8');
});
