import { completeMatchingIfShown } from './matching';
// Test end-to-end delle statistiche: import di 3 lemmi, 2 ripassi, pagina Statistiche con conteggi coerenti.
import { expect, test } from '@playwright/test';
import { openFold } from './statistiche-aiuto';
import { disableHskAutoAdd, disableMatching } from './seed';
import type { Page } from '@playwright/test';

/** Risponde alla scheda corrente e dice se la risposta ha valso «Di nuovo» (scelta sbagliata). */
async function answerOnce(page: Page): Promise<boolean> {
  // Un giro di accoppiamento non è una scelta sbagliata di una carta singola: non conta come errore.
  if (await completeMatchingIfShown(page)) return false;
  const options = page.locator('.exercise__option');
  if (await options.count()) {
    await options.first().click();
    const next = page.getByRole('button', { name: 'Avanti' });
    const bar = page.getByRole('group', { name: 'Come è andata?' });
    await expect(next.or(bar)).toBeVisible();
    if (await next.isVisible()) {
      await next.click();
      return true;
    }
    await bar.getByRole('button', { name: /Bene/ }).click();
    return false;
  }
  await page.locator('.exercise__prompt').click();
  await page
    .getByRole('group', { name: 'Come è andata?' })
    .getByRole('button', { name: /Bene/ })
    .click();
  return false;
}

test('importa 3 lemmi, fa 2 ripassi e le statistiche tornano', async ({ page }) => {
  await disableHskAutoAdd(page);
  await disableMatching(page);
  await page.goto('/archivio/import-export');
  const csv = [
    'simplified,pinyin,meanings_it,hsk_level,tags',
    '书,shu1,libro,1,',
    '水,shui3,acqua,1,',
    '火,huo3,fuoco,1,',
  ].join('\n');
  await page.getByLabel('Scegli un file CSV').setInputFiles({
    name: 'tre.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv, 'utf-8'),
  });
  await page.getByRole('button', { name: "Conferma l'import" }).click();
  await expect(page.getByRole('heading', { name: 'Import completato' })).toBeVisible();

  // Prima di studiare: tutto a zero (con i lemmi già contati) e niente errori.
  await page
    .getByRole('navigation', { name: 'Navigazione principale' })
    .getByRole('link', { name: 'Statistiche' })
    .click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Statistiche' }),
  ).toBeVisible();
  await openFold(page, 'Tutti i numeri');
  await expect(page.getByTestId('lemmas-total')).toHaveText('3');
  await expect(page.getByTestId('reviews-today')).toHaveText('0');
  await openFold(page, 'Costanza e tempo');
  await expect(page.getByTestId('streak')).toHaveText('0 giorni');
  await openFold(page, 'Parole');
  await expect(page.getByTestId('errors-empty')).toBeVisible();

  // Due ripassi, poi si termina la sessione (il terzo lemma resta nuovo).
  await page.goto('/');
  await page.getByRole('link', { name: 'Continua ripasso' }).click();
  await expect(page).toHaveURL(/\/allenamento\/sessione/);
  const progress = page.locator('.session__progress');
  let again = 0;
  for (let i = 0; i < 2; i++) {
    await expect(progress).toContainText(`${i}/`);
    if (await answerOnce(page)) again += 1;
  }
  await expect(progress).toContainText('2/');
  await page.getByRole('button', { name: 'Termina' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page
    .getByRole('navigation', { name: 'Navigazione principale' })
    .getByRole('link', { name: 'Statistiche' })
    .click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Statistiche' }),
  ).toBeVisible();

  // Riepilogo.
  await openFold(page, 'Tutti i numeri');
  await openFold(page, 'Costanza e tempo');
  await openFold(page, 'Livelli HSK');
  await openFold(page, 'Parole');
  await expect(page.getByTestId('lemmas-total')).toHaveText('3');
  await expect(page.getByTestId('lemmas-active')).toHaveText('3');
  await expect(page.getByTestId('lemmas-archived')).toHaveText('0');
  // HSK 1: 2 appresi su 3; gli altri livelli vuoti (nel gruppo «Livelli HSK»).
  await expect(page.getByTestId('hsk-1')).toContainText('2 appresi su 3');
  await expect(page.getByTestId('hsk-2')).toContainText('0 appresi su 0');
  // Ripasso: 2 risposte oggi, quindi anche in 7 e 30 giorni; troppo poche per una percentuale.
  await expect(page.getByTestId('reviews-today')).toHaveText('2');
  await expect(page.getByTestId('reviews-7')).toHaveText('2');
  await expect(page.getByTestId('reviews-30')).toHaveText('2');
  await expect(page.getByTestId('quality')).toContainText('dati insufficienti');
  // Le 2 carte iniziate sono scadute o in scadenza a breve: in totale 2.
  const overdue = Number(await page.getByTestId('due-overdue').innerText());
  const next7 = Number(await page.getByTestId('due-next7').innerText());
  expect(overdue + next7).toBe(2);
  // Costanza: un giorno di serie, un giorno attivo, 30 quadrati.
  await expect(page.getByTestId('streak')).toHaveText('1 giorno');
  await expect(page.getByTestId('active-days')).toHaveText('1 su 30');
  await expect(
    page.getByRole('list', { name: /Ultimi 30 giorni/ }).getByRole('listitem'),
  ).toHaveCount(30);
  // Tempo: la sessione è durata meno di un minuto.
  await expect(page.getByTestId('minutes-7')).toHaveText('0 minuti');
  // Errori ricorrenti: un lemma per ogni scelta sbagliata, con cinese e pinyin.
  if (again === 0) {
    await expect(page.getByTestId('errors-empty')).toBeVisible();
  } else {
    const items = page.getByTestId('errors-list').getByRole('listitem');
    await expect(items).toHaveCount(again);
    await expect(items.first().locator('.pinyin')).not.toBeEmpty();
    await expect(items.first()).toContainText('Di nuovo: 1 volta');
  }
});
