// Test end-to-end delle frasi toccabili: la scheda della parola, la traduzione, le Bozze e il foglio della scheda.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test.use({ viewport: { width: 390, height: 844 } });

test('da una frase della scheda: traduzione, Bozze e scheda senza lasciare la pagina', async ({
  page,
}) => {
  await seed(page, { lemmas: 1, examples: 1 });
  await page.goto('/archivio/lemma/lemma-00000');
  const sentence = page.locator('.example__zh');
  await sentence.locator('.tap-word').first().click();
  const sheet = page.getByTestId('activity-word');
  await sheet.getByRole('button', { name: 'Traduci la frase' }).click();
  await expect(sheet).toContainText("Frase d'esempio 0.");
  await sheet.getByRole('button', { name: 'Bozze' }).click();
  await expect(
    sheet.getByRole('button', { name: 'Apri la scheda completa' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Apri la scheda completa' }).click();
  await expect(page.locator('.word-tap .sheet')).toBeVisible();
  await expect(page).toHaveURL(/lemma-00000$/);
});

test('nella frase con lacuna il tocco su una parola non gira né risponde', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 4,
    examples: 4,
    withStates: { count: 4, competencies: ['cloze'] },
    settings: { 'srs.competencies': ['cloze'] },
  });
  await page.goto('/allenamento/sessione');
  const sentence = page.locator('.exercise__sentence');
  await sentence.locator('.tap-word').first().click();
  await expect(page.getByTestId('activity-word')).toBeVisible();
  await expect(sentence.locator('.exercise__blank')).toBeVisible();
});
