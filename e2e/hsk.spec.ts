// Test end-to-end della lista HSK 3.0: griglia, «Studia» verso le Bozze, risposta dell'AI e aggiunta automatica nella Home.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('griglia HSK: tocco su una parola grigia, «Studia» e la parola compare nelle Bozze', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/archivio/hsk');
  await expect(page.getByRole('heading', { name: 'Griglia HSK 3.0' })).toBeVisible();
  await page.locator('summary', { hasText: 'HSK 1' }).click();
  const gray = page.locator('button.hsk-cell--missing').first();
  await expect(gray).toBeVisible();
  const label = await gray.getAttribute('aria-label');
  const zh = (label ?? '').split(':')[0];
  await gray.click();
  await page.getByRole('button', { name: 'Studia', exact: true }).click();
  await expect(page.getByTestId('hsk-message')).toContainText('Bozze');
  // Ora la casella non è più grigia.
  await expect(page.locator(`[data-state="added"][aria-label^="${zh}:"]`)).toBeVisible();

  await page.goto('/archivio/bozze');
  await expect(page.getByTestId('draft-item').filter({ hasText: zh })).toBeVisible();
});

test("Bozze: una risposta non valida è rifiutata con la riga, una valida si applica dopo l'anteprima", async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/archivio/hsk');
  await page.locator('summary', { hasText: 'HSK 1' }).click();
  const gray = page.locator('button.hsk-cell--missing').first();
  const zh = ((await gray.getAttribute('aria-label')) ?? '').split(':')[0];
  await gray.click();
  await page.getByRole('button', { name: 'Studia', exact: true }).click();
  await expect(page.getByTestId('hsk-message')).toBeVisible();
  await page.goto('/archivio/bozze');

  const paste = page.getByLabel(/Incolla qui la risposta/);
  await paste.fill('[\n{"zh":"' + zh + '",\n"it": }\n]');
  await page.getByRole('button', { name: 'Controlla' }).click();
  await expect(page.getByTestId('drafts-issues')).toContainText('riga 3');

  await paste.fill(`[{"zh":"${zh}","it":"significato di prova","note":"nota di prova"}]`);
  await page.getByRole('button', { name: 'Controlla' }).click();
  await expect(page.getByTestId('drafts-preview')).toContainText('significato di prova');
  await page.getByRole('button', { name: /Applica a 1 parole/ }).click();
  await expect(page.getByTestId('drafts-applied')).toContainText('Modificata 1 parola');
  // La parola è completa: esce dalle Bozze.
  await expect(page.getByTestId('draft-item').filter({ hasText: zh })).toHaveCount(0);
});

test('Home: con poche parole nuove si aggiunge la decina successiva e la Home lo dice', async ({
  page,
}) => {
  await seed(page, { lemmas: 3, hskAutoAdd: true });
  await page.goto('/');
  const summary = page.getByTestId('hsk-auto-summary');
  await expect(summary).toContainText('Ho aggiunto 10 parole HSK');
  await expect(summary).toContainText('livello 1');
});
