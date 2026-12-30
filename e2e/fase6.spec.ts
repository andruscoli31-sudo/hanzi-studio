import { completeMatchingIfShown } from './matching';
// Test end-to-end della fase 6: una sessione di ripasso infinito e una di scrittura (produzione), con i conteggi in Statistiche.
import { expect, test } from '@playwright/test';
import { openFold } from './statistiche-aiuto';
import type { Page } from '@playwright/test';
import { seed } from './seed';

const rateGood = (page: Page) =>
  page
    .getByRole('group', { name: 'Come è andata?' })
    .getByRole('button', { name: /Bene/ })
    .click();

/** Risponde senza scrivere: scelta della prima opzione, «Mostra la risposta» o «Non lo so». */
async function answerAny(page: Page) {
  await completeMatchingIfShown(page);
  const options = page.locator('.exercise__option');
  const competency = await page.locator('.exercise').getAttribute('data-competency');
  if (competency === 'writing' || competency === 'production') {
    await page.getByRole('button', { name: 'Non lo so' }).click();
    await page.getByRole('button', { name: 'Avanti' }).click();
  } else if (await options.count()) {
    await options.first().click();
    const next = page.getByRole('button', { name: 'Avanti' });
    const bar = page.getByRole('group', { name: 'Come è andata?' });
    await expect(next.or(bar)).toBeVisible();
    if (await next.isVisible()) await next.click();
    else await rateGood(page);
  } else {
    await page.locator('.exercise__prompt').click();
    await rateGood(page);
  }
}

/** Righe della tabella delle risposte regolari, lette da IndexedDB. */
const countReviews = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const r = indexedDB.open('hanzi-studio');
        r.onerror = () => reject(r.error);
        r.onsuccess = () => {
          const q = r.result.transaction('reviews').objectStore('reviews').count();
          q.onsuccess = () => resolve(q.result);
        };
      }),
  );

test('ripasso infinito: revisioni extra contate a parte, senza toccare lo stato', async ({
  page,
}) => {
  // 6 lemmi con il riconoscimento già studiato e in scadenza tra 5 giorni: niente da ripassare oggi.
  await seed(page, {
    lemmas: 6,
    withStates: { count: 6, competencies: ['recognition'], dueOffsetMs: 5 * 86_400_000 },
  });
  await page.goto('/allenamento');
  await page.getByRole('link', { name: 'Ripassa ancora' }).click();
  await expect(page).toHaveURL(/modo=extra/);
  for (let i = 0; i < 3; i++) {
    await expect(page.locator('.session__progress')).toContainText(`${i}/`);
    await answerAny(page);
  }
  // «Termina» torna subito alla Home (il riepilogo compare solo a fine naturale): i conteggi si leggono in Statistiche.
  await page.getByRole('button', { name: 'Termina' }).click();
  expect(await countReviews(page)).toBe(0);

  await page.goto('/statistiche');
  await openFold(page, 'Tutti i numeri');
  await expect(page.getByTestId('extra-today')).toHaveText('3');
  await expect(page.getByTestId('extra-7')).toHaveText('3');
});

test('scrittura (produzione): giusta, sbagliata, da verificare e contestata', async ({
  page,
}) => {
  await page.addInitScript(() => window.localStorage.setItem('writing.mode', 'strokes'));
  await seed(page, {
    lemmas: 4,
    withStates: { count: 4, competencies: ['recognition'], dueOffsetMs: 5 * 86_400_000 },
  });
  await page.goto('/allenamento');
  await page.getByRole('link', { name: 'Inizia la scrittura' }).click();
  const card = page.locator('.exercise[data-competency="production"]');
  const input = page.getByLabel('La tua risposta');

  // 1) Giusta: dal significato «significato N» si scrive il carattere del lemma N.
  await expect(card).toBeVisible();
  const text = await page.locator('.exercise__meaning--big').first().textContent();
  const n = Number(/significato (\d+)/.exec(text ?? '')?.[1]);
  await input.fill(String.fromCodePoint(0x4e00 + n));
  await page.getByRole('button', { name: 'Verifica' }).click();
  await expect(page.getByTestId('production-result')).toHaveAttribute(
    'data-verdict',
    'correct',
  );
  await rateGood(page);

  // 2) Sbagliata: «Non lo so» vale «Di nuovo».
  await expect(page.locator('.session__progress')).toContainText('1/');
  await page.getByRole('button', { name: 'Non lo so' }).click();
  await expect(page.getByTestId('production-result')).toHaveAttribute(
    'data-verdict',
    'wrong',
  );
  await page.getByRole('button', { name: 'Avanti' }).click();

  // 3) Da verificare, ammessa come sbagliata.
  await expect(page.locator('.session__progress')).toContainText('2/');
  await input.fill('qualcosa');
  await page.getByRole('button', { name: 'Verifica' }).click();
  await expect(page.getByTestId('production-result')).toHaveAttribute(
    'data-verdict',
    'unverified',
  );
  await page.getByRole('button', { name: 'Era sbagliata' }).click();
  await page.getByRole('button', { name: 'Avanti' }).click();

  // 4) Da verificare, contestata: la contestazione si registra, poi si sceglie il voto.
  await expect(page.locator('.session__progress')).toContainText('3/');
  await input.fill('altro');
  await page.getByRole('button', { name: 'Verifica' }).click();
  await page.getByRole('button', { name: 'Contesto: è giusta' }).click();
  await expect(page.getByText('Contestazione registrata')).toBeVisible();
  await rateGood(page);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Sessione terminata' }),
  ).toBeVisible();
  await expect(page.getByTestId('summary-seen')).toHaveText('4');
  await expect(page.getByTestId('summary-extra')).toHaveText('0');

  await page.goto('/statistiche');
  await openFold(page, 'Tutti i numeri');
  await expect(page.getByTestId('production-total')).toHaveText('4');
  await expect(page.getByTestId('production-correct')).toHaveText('1');
  await expect(page.getByTestId('production-wrong')).toHaveText('1');
  await expect(page.getByTestId('production-unverified')).toHaveText('2');
  await expect(page.getByTestId('production-contests')).toHaveText('1');
});
