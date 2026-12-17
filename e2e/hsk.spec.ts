// Test end-to-end della lista HSK 3.0: griglia, «Studia» verso le Bozze, risposta dell'AI e aggiunta automatica nella Home.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('griglia HSK: tocco su una parola grigia, «Studia» e la parola compare nelle Bozze', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/archivio/hsk');
  await expect(page.getByRole('heading', { name: 'Griglia HSK 3.0' })).toBeVisible();
  await page.getByRole('button', { name: '1', exact: true }).click();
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

test("Bozze: una riga sbagliata è indicata con il numero, una giusta si applica dopo l'anteprima", async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/archivio/hsk');
  await page.getByRole('button', { name: '1', exact: true }).click();
  const gray = page.locator('button.hsk-cell--missing').first();
  const zh = ((await gray.getAttribute('aria-label')) ?? '').split(':')[0];
  await gray.click();
  await page.getByRole('button', { name: 'Studia', exact: true }).click();
  await page.goto('/bozze');

  const paste = page.getByLabel("Incolla la risposta dell'AI");
  const read = page.getByRole('button', {
    name: 'Leggi la risposta, per aggiungere quei contenuti',
  });
  // Seconda riga con pochi campi: l'errore indica la riga 2 e non si applica nulla.
  await paste.fill(`${zh};ni3;HSK1;prova\n山;shān`);
  await read.click();
  await expect(page.getByTestId('drafts-issues')).toContainText('Riga 2');
  await expect(page.getByTestId('drafts-preview')).toHaveCount(0);

  await paste.fill(`${zh};nǐhǎo;HSK1;significato di prova. 你好。`);
  await read.click();
  await expect(page.getByTestId('drafts-preview')).toContainText('significato di prova');
  await page.getByRole('button', { name: /Conferma e aggiungi 1 voci/ }).click();
  await expect(page.getByTestId('drafts-applied')).toContainText('Fatto: 1 voce');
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
