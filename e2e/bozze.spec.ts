// Test end-to-end delle Bozze: menu «+», copia del prompt, cancellazione dalla lista e risposta con righe corrette.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('la casella «+ Aggiungi alle Bozze» aggiunge la parola; copia tutto copia il prompt e segna le bozze inviate', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await seed(page, { lemmas: 1 });
  await page.goto('/bozze');
  await page.getByPlaceholder('Aggiungi una parola cinese').fill('山');
  await page.getByRole('button', { name: '+ Aggiungi alle Bozze' }).click();
  await expect(page.getByTestId('draft-item').filter({ hasText: '山' })).toBeVisible();

  await page.getByRole('button', { name: "Copia tutto per l'AI" }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'bozze copiate' }),
  ).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Sei un assistente per un'app di studio del cinese");
  expect(copied).toContain('山');
  await expect(page.getByText(/inviata /)).toBeVisible();
});

test('una bozza si cancella dalla lista (resta nel registro, come archiviata)', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/archivio/hsk');
  await page.getByRole('button', { name: '1', exact: true }).click();
  const gray = page.locator('button.hsk-cell--missing').first();
  const zh = ((await gray.getAttribute('aria-label')) ?? '').split(':')[0];
  await gray.click();
  await page.getByRole('button', { name: 'Studia', exact: true }).click();
  // Aspetta che la parola sia scritta prima di cambiare pagina.
  await expect(page.getByTestId('hsk-message')).toBeVisible();
  await page.goto('/bozze');
  const item = page.getByTestId('draft-item').filter({ hasText: zh });
  await expect(item).toBeVisible();
  page.once('dialog', (d) => void d.accept());
  await item.getByRole('button', { name: `Cancella ${zh}` }).click();
  await expect(item).toHaveCount(0);
});
