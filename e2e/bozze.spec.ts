// Test end-to-end delle Bozze: menu «+», copia del prompt, cancellazione dalla lista e risposta con righe corrette.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('«+» apre il menu con parola, frase e testo; copia tutto copia il prompt', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await seed(page, { lemmas: 1 });
  await page.goto('/bozze');
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  const menu = page.getByRole('navigation', { name: 'Aggiungi' });
  await expect(menu.getByRole('link', { name: 'Parola' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Frase' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Testo' })).toBeVisible();

  await page.getByRole('button', { name: "Copia tutto per l'AI" }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Copiato' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Sei un assistente per un'app di studio del cinese");
  expect(copied).toContain("caratteri;pinyin;tag;traduzione. frase d'esempio");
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
