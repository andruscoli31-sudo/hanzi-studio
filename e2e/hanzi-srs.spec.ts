// Test end-to-end dell'import da Hanzi SRS: fixture sintetica, anteprima, conferma, Archivio, Statistiche, secondo import.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openFold } from './statistiche-aiuto';
import { disableHskAutoAdd } from './seed';
import type { Page } from '@playwright/test';

const FIXTURE = readFileSync('src/test/fixtures/hanzi-srs-sintetico.json');

async function chooseBackup(page: Page) {
  await page.goto('/archivio/import-export');
  await page.getByRole('link', { name: 'Importa da Hanzi SRS' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Importa da Hanzi SRS' }),
  ).toBeVisible();
  await page.getByLabel('Scegli il backup JSON di Hanzi SRS').setInputFiles({
    name: 'sintetico.json',
    mimeType: 'application/json',
    buffer: FIXTURE,
  });
  await expect(
    page.getByRole('heading', { name: '2. Anteprima di sintetico.json' }),
  ).toBeVisible();
}

test('un file che non è un backup di Hanzi SRS dà un messaggio chiaro', async ({
  page,
}) => {
  await page.goto('/archivio/import-hanzi-srs');
  await page.getByLabel('Scegli il backup JSON di Hanzi SRS').setInputFiles({
    name: 'altro.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ dict: [], cards: [] })),
  });
  await expect(page.getByRole('alert')).toHaveText(
    'Non sembra un backup di Hanzi SRS: mancano le sezioni srs, log.',
  );
});

test('importa la fixture: anteprima, conferma, Archivio, Statistiche e nessun duplicato al secondo import', async ({
  page,
}) => {
  await disableHskAutoAdd(page);
  await chooseBackup(page);

  // Anteprima: nessuna scrittura, conteggi e problemi.
  await expect(page.getByTestId('legacy-lemmas-new')).toHaveText('16');
  // Modello HSK 3.0: livello assegnato, solo tag 2.0, senza livello.
  await expect(page.getByTestId('legacy-with-level')).toHaveText('3');
  await expect(page.getByTestId('legacy-only-hsk2')).toHaveText('1');
  await expect(page.getByTestId('legacy-without-level')).toHaveText('12');
  await expect(page.getByTestId('legacy-lemmas-existing')).toHaveText('0');
  await expect(page.getByTestId('legacy-lemmas-incomplete')).toHaveText('2');
  await expect(page.getByTestId('legacy-examples')).toHaveText('7 nuove, 0 già presenti');
  // Stati e ripassi non sono zero: tutto va alla competenza riconoscimento.
  await expect(page.getByTestId('legacy-states')).toHaveText('7 nuove, 0 già presenti');
  await expect(page.getByTestId('legacy-reviews')).toHaveText('28 nuove, 0 già presenti');
  await expect(page.getByTestId('legacy-grades')).toHaveText(
    'Voto 0 → 1 (Ancora): 1; voto 5 → 4 (Facile): 0',
  );
  await expect(page.getByTestId('legacy-unknown-kind')).toHaveText('2');
  await expect(page.getByTestId('legacy-competency')).toContainText('riconoscimento');
  await expect(page.getByTestId('legacy-long-texts')).toHaveText('2');
  await expect(page.getByTestId('legacy-kinds')).toHaveText('s (28), x (2)');
  await expect(page.getByRole('radio')).toHaveCount(0);
  const issues = page.getByTestId('legacy-issues');
  await expect(issues.locator('[data-kind="srsDKey"]')).toContainText('d_d14');
  await expect(issues.locator('[data-kind="unknownKind"]')).toContainText('x');
  await expect(page.getByTestId('legacy-unknown-kind-case')).toHaveText(
    'Tipo «x»: 2 casi, salvati come sono',
  );
  // Caratteri cinesi con il pinyin (o l'indicazione che manca).
  await expect(issues.locator('[data-kind="missingTranslation"]')).toContainText(
    '天气 tiānqì',
  );
  await expect(issues.locator('[data-kind="missingPinyin"]')).toContainText(
    '电脑 (senza pinyin)',
  );
  const notMigrated = page.getByTestId('legacy-not-migrated');
  await expect(notMigrated).toContainText('Note: 2');
  await expect(notMigrated).toContainText('Elementi cancellati: 2');
  await expect(notMigrated).toContainText('faces, keys, sel');

  // L'anteprima non ha scritto nulla.
  await page.goto('/archivio');
  await expect(page.getByText("L'archivio è vuoto.", { exact: false })).toBeVisible();

  // Conferma: prima la copia di sicurezza (scaricata), poi l'import.
  await chooseBackup(page);
  const [safety] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: "Conferma l'import" }).click(),
  ]);
  expect(safety.suggestedFilename()).toMatch(/^hanzi-studio_copia-sicurezza_.*\.json$/);
  await expect(
    page.getByRole('heading', { name: 'Import da Hanzi SRS completato' }),
  ).toBeVisible();

  // Archivio: 16 lemmi; la scheda di 书 ha pinyin, categoria, tag e la frase d'esempio.
  await page.getByRole('link', { name: 'Archivio' }).last().click();
  await expect(page.getByText('16 lemmi')).toBeVisible();
  await page.getByRole('link', { name: /书/ }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: '书' })).toBeVisible();
  await expect(page.getByText('#base')).toBeVisible();
  await expect(page.getByText('我看书。')).toBeVisible();

  // Statistiche della fase 3: lemmi e stati importati.
  await page.goto('/statistiche');
  await openFold(page, 'Tutti i numeri');
  await expect(page.getByTestId('lemmas-total')).toHaveText('16');
  await openFold(page, 'Livelli HSK');
  // Le parole senza livello nel backup lo ricevono dalla lista HSK 3.0 (R2): nessuna resta senza livello.
  await expect(page.getByTestId('hsk-none')).toHaveCount(0);
  const overdue = Number(await page.getByTestId('due-overdue').innerText());
  const next7 = Number(await page.getByTestId('due-next7').innerText());
  expect(overdue + next7).toBe(7);

  // Secondo import dello stesso file: tutto già presente.
  await chooseBackup(page);
  await expect(page.getByTestId('legacy-lemmas-new')).toHaveText('0');
  await expect(page.getByTestId('legacy-lemmas-existing')).toHaveText('16');
  await expect(page.getByTestId('legacy-reviews')).toHaveText('0 nuove, 28 già presenti');
  await page.getByRole('button', { name: "Conferma l'import" }).click();
  await expect(
    page.getByRole('heading', { name: 'Import da Hanzi SRS completato' }),
  ).toBeVisible();
  await page.goto('/statistiche');
  await openFold(page, 'Tutti i numeri');
  await expect(page.getByTestId('lemmas-total')).toHaveText('16');
});
