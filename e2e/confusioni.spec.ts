// Test end-to-end delle parole confuse: scritta al posto di un'altra, indicata dopo «Di nuovo», mostrata in Statistiche e nella scheda.
import { expect, test } from '@playwright/test';
import { openFold } from './statistiche-aiuto';
import { seed } from './seed';

test.use({ viewport: { width: 390, height: 844 } });

test('una parola scritta al posto di un’altra resta come confusione', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 2,
    withStates: { count: 2, competencies: ['production'] },
  });
  await page.goto('/allenamento/sessione?c=production');
  // Due parole: 一 (significato 0) e 丁 (significato 1). Si scrive l'altra.
  const text = await page.locator('.exercise__meaning--big').first().textContent();
  const other = text?.includes('0') ? '丁' : '一';
  await page.getByLabel('La tua risposta').fill(other);
  await page.getByRole('button', { name: 'Verifica' }).click();
  await expect(page.getByTestId('production-result')).toHaveAttribute(
    'data-verdict',
    'wrong',
  );
  await page.getByRole('button', { name: 'Avanti' }).click();

  await page.goto('/statistiche');
  await openFold(page, 'Parole');
  const pairs = page.getByTestId('confused-pairs').getByRole('listitem');
  await expect(pairs).toHaveCount(1);
  await expect(pairs).toContainText('1 volta');
  await pairs.getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: 'Confusa con' })).toBeVisible();
});

test('dopo «Di nuovo» si può indicare la parola confusa, senza fermare il ripasso', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 4,
    withStates: { count: 4, competencies: ['recognition'] },
  });
  await page.goto('/allenamento/sessione?c=recognition');
  const word = page.locator('.exercise__hanzi');
  const first = await word.textContent();
  await word.click();
  await page.getByRole('button', { name: /Di nuovo/ }).click();
  // La carta dopo è già pronta: la domanda sta sotto e si può ignorare.
  const strip = page.getByTestId('confusion-strip');
  await expect(strip).toContainText(first!);
  await expect(word).not.toHaveText(first!);
  await strip.getByRole('button', { name: 'Altra…' }).click();
  await strip.getByLabel('Cerca la parola confusa').fill('p');
  await strip.locator('.confusion__word').first().click();
  await expect(page.getByText(/^Segnato: /)).toBeVisible();
  await expect(strip).toHaveCount(0);

  await word.click();
  await page.getByRole('button', { name: /Di nuovo/ }).click();
  await expect(strip).toBeVisible();
  await page.locator('.exercise__hanzi').click();
  await expect(strip).toHaveCount(0);

  await page.goto('/statistiche');
  await openFold(page, 'Parole');
  await expect(page.getByTestId('confused-pairs').getByRole('listitem')).toHaveCount(1);
});
