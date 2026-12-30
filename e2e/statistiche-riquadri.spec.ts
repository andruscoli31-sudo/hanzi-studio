// Test end-to-end dei riquadri di Statistiche e dell'elenco filtrabile per livello HSK.
import { expect, test } from '@playwright/test';
import { openFold } from './statistiche-aiuto';
import { seed } from './seed';

test('i riquadri aprono l elenco delle parole; il gruppo HSK apre l elenco filtrabile', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/statistiche');
  await openFold(page, 'Parole');

  await page.locator('li[data-tile="new"] button').click();
  await expect(page.getByTestId('tile-words')).toBeVisible();
  await expect(page.getByTestId('tile-words').locator('li')).toHaveCount(3);

  await openFold(page, 'Livelli HSK');
  await page.getByTestId('hsk-1').getByRole('button').click();
  await expect(page.getByTestId('hsk-words').locator('li')).toHaveCount(1);
  const filter = page.getByRole('searchbox', {
    name: 'Filtra per parola, pinyin o significato',
  });
  await filter.fill('zzzz-nessuna');
  await expect(page.getByText('Nessuna parola corrisponde.')).toBeVisible();
});

test('Abilità mostra ricordate e qualità per ogni abilità', async ({ page }) => {
  await seed(page, { lemmas: 2 });
  await page.goto('/statistiche');
  await openFold(page, 'Abilità');
  await expect(page.getByTestId('chart-quality')).toContainText('Qualità per competenza');
  await expect(page.getByText('Ritenzione per competenza').first()).toBeVisible();
});
