// Test end-to-end dei riquadri cliccabili e del periodo (PR P3): il riquadro apre l'elenco delle sue parole; il periodo cambia i giorni del grafico.
import { expect, test } from '@playwright/test';
import { openFold } from './statistiche-aiuto';
import { seed } from './seed';

test('riquadro cliccabile apre l’elenco delle parole; il periodo cambia i giorni del grafico', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/statistiche');
  await openFold(page, 'Parole');
  const total = page.locator('li[data-tile="total"] button');
  await total.click();
  await expect(total).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('tile-words').locator('li')).toHaveCount(3);
  await total.click();
  await expect(page.getByTestId('tile-words')).toHaveCount(0);

  // Il riquadro «da recuperare» senza errori: l'elenco resta vuoto ma c'è.
  await page.locator('li[data-tile="toRecover"] button').click();
  await expect(page.getByTestId('tile-words')).toContainText('da recuperare');

  // Periodo: per default è «Mese» (30 giorni); con 7 giorni le barre sono 7.
  const period = page.getByLabel('Periodo');
  await expect(period).toHaveValue('30');
  await period.selectOption('7');
  await expect(page.locator('.stats-chart rect')).toHaveCount(14); // 7 giorni × 2 (ricordate e non ricordate)
});
