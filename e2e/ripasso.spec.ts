// Test end-to-end del ripasso: sessione completa, annullamento, pinyin nascosto, tastiera, limite di nuovi lemmi, reset.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seed } from './seed';

const progress = (page: Page) => page.locator('.session__progress');

/** Risponde alla scheda corrente: sceglie la prima opzione o rivela, poi valuta (o prosegue se sbagliata). */
async function answerCurrent(
  page: Page,
  rating: 'Di nuovo' | 'Difficile' | 'Bene' | 'Facile',
) {
  const options = page.locator('.exercise__option');
  // Scrittura a mano e produzione: qui non si scrive (ci sono test dedicati), «Non lo so» e si prosegue.
  const competency = await page.locator('.exercise').getAttribute('data-competency');
  if (competency === 'writing' || competency === 'production') {
    await page.getByRole('button', { name: 'Non lo so' }).click();
    await page.getByRole('button', { name: 'Avanti' }).click();
    return;
  }
  if (await options.count()) {
    await options.first().click();
    // Se la scelta era sbagliata viene registrato "Di nuovo" e compare "Avanti"; altrimenti si valuta.
    const next = page.getByRole('button', { name: 'Avanti' });
    const bar = page.getByRole('group', { name: 'Come è andata?' });
    await expect(next.or(bar)).toBeVisible();
    if (await next.isVisible()) await next.click();
    else await bar.getByRole('button', { name: new RegExp(rating) }).click();
  } else {
    await page.getByRole('button', { name: 'Mostra la risposta' }).click();
    await page
      .getByRole('group', { name: 'Come è andata?' })
      .getByRole('button', { name: new RegExp(rating) })
      .click();
  }
}

test('Oggi mostra il piano e una sessione completa aggiorna le carte viste', async ({
  page,
}) => {
  // 12 lemmi: 8 con riconoscimento in scadenza (le altre modalità non ancora provate), 4 nuovi.
  await seed(page, {
    lemmas: 12,
    withStates: { count: 8, competencies: ['recognition'] },
    examples: 8,
  });
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Buon/);
  await expect(page.getByTestId('due-total')).toContainText('Riconoscimento: 8');
  await expect(page.getByTestId('reason')).toContainText('8 ripassi in scadenza');
  await expect(page.getByTestId('new-available')).toContainText('4 da introdurre');
  await expect(page.getByTestId('cards-seen')).toHaveText('0');

  await page.getByRole('link', { name: 'Inizia ripasso' }).click();
  await expect(page).toHaveURL(/\/allenamento\/sessione/);
  // Modalità immersiva: niente barra di navigazione durante gli esercizi.
  await expect(
    page.getByRole('navigation', { name: 'Navigazione principale' }),
  ).toHaveCount(0);

  const ratings = ['Bene', 'Facile', 'Difficile', 'Di nuovo', 'Bene', 'Bene'] as const;
  const modes = new Set<string>();
  for (let i = 0; i < ratings.length; i++) {
    await expect(progress(page)).toContainText(`${i} di`);
    modes.add((await page.locator('.exercise').getAttribute('data-competency')) ?? '');
    await answerCurrent(page, ratings[i]);
  }
  expect(modes.size).toBeGreaterThan(1); // le modalità si alternano
  await page.getByRole('button', { name: 'Termina' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sessione terminata' }),
  ).toBeVisible();
  await expect(page.getByTestId('summary-seen')).toHaveText('6');

  await page.getByRole('link', { name: 'Torna a Oggi' }).click();
  await expect(page.getByTestId('cards-seen')).toHaveText('6');
  await expect(page.getByTestId('sessions-done')).toHaveText('1');
});

test('annulla l’ultima risposta con il pulsante e con Ctrl+Z', async ({ page }) => {
  await seed(page, {
    lemmas: 6,
    withStates: { count: 6, competencies: ['recognition'] },
  });
  await page.goto('/allenamento/sessione?modo=oggi');
  await expect(progress(page)).toContainText('0 di');
  const undo = page.getByRole('button', { name: 'Annulla ultima risposta' });
  await expect(undo).toBeDisabled();

  const first = await page.locator('.exercise__hanzi').first().innerText();
  await answerCurrent(page, 'Bene');
  await expect(progress(page)).toContainText('1 di');
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(progress(page)).toContainText('0 di');
  await expect(page.getByText('Ultima risposta annullata.')).toBeVisible();
  // Lo stesso lemma torna in testa e lo stato è come prima della risposta.
  await expect(page.locator('.exercise__hanzi').first()).toHaveText(first);

  await answerCurrent(page, 'Facile');
  await expect(progress(page)).toContainText('1 di');
  await page.keyboard.press('Control+z');
  await expect(progress(page)).toContainText('0 di');
});

test('il pinyin è nascosto nella domanda e compare dopo la rivelazione (e segue il pulsante)', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 4,
    withStates: { count: 4, competencies: ['recognition'] },
  });
  await page.goto('/allenamento/sessione?modo=allenamento&c=recognition&nuovi=0');
  await expect(page.locator('.exercise[data-competency="recognition"]')).toBeVisible();
  await expect(page.locator('.exercise__pinyin')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mostra la risposta' }).click();
  await expect(page.locator('.exercise__pinyin')).toBeVisible();

  // Il pulsante «Pinyin» in alto nasconde il pinyin anche dopo la rivelazione.
  await page.getByRole('button', { name: 'Pinyin', pressed: true }).click();
  await expect(page.locator('.exercise__pinyin')).toHaveCount(0);
});

test('tastiera: Spazio rivela, 1-4 valutano', async ({ page }) => {
  await seed(page, {
    lemmas: 5,
    withStates: { count: 5, competencies: ['recognition'] },
  });
  await page.goto('/allenamento/sessione?modo=allenamento&c=recognition&nuovi=0');
  await expect(progress(page)).toContainText('0 di');
  // La scheda si costruisce dopo il conteggio: si aspetta che ci sia prima di premere Spazio.
  await expect(page.getByRole('button', { name: 'Mostra la risposta' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('group', { name: 'Come è andata?' })).toBeVisible();
  await page.waitForTimeout(350); // il blocco anti doppio tasto
  await page.keyboard.press('3');
  await expect(progress(page)).toContainText('1 di');
  await expect(page.getByRole('button', { name: 'Mostra la risposta' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('group', { name: 'Come è andata?' })).toBeVisible();
  await page.waitForTimeout(350);
  await page.keyboard.press('4');
  await expect(progress(page)).toContainText('2 di');
});

test('il limite di nuovi lemmi al giorno è rispettato', async ({ page }) => {
  await seed(page, { lemmas: 12 });
  await page.goto('/impostazioni');
  const input = page.getByLabel('Nuovi lemmi al giorno');
  await input.fill('3');
  await input.blur();
  await page.goto('/');
  await expect(page.getByTestId('new-available')).toContainText(
    '3 da introdurre (limite giornaliero: 3)',
  );

  await page.getByRole('link', { name: 'Inizia ripasso' }).click();
  for (let i = 0; i < 3; i++) {
    await expect(progress(page)).toContainText(`${i} di 3`);
    await answerCurrent(page, 'Bene');
  }
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sessione terminata' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Torna a Oggi' }).click();
  await expect(page.getByTestId('new-available')).toContainText('0 da introdurre');
  await expect(page.getByText("Per ora non c'è niente da ripassare.")).toBeVisible();
});

test('impostazioni del ripasso: swipe spento di default; il reset chiede due conferme e lascia l’archivio', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 5,
    withStates: { count: 5, competencies: ['recognition', 'recall'] },
  });
  await page.goto('/impostazioni');
  await expect(page.getByLabel('Attiva lo swipe sul telefono')).not.toBeChecked();
  await page.getByLabel('Attiva lo swipe sul telefono').check();
  await page.reload();
  await expect(page.getByLabel('Attiva lo swipe sul telefono')).toBeChecked();

  await page.getByRole('button', { name: 'Reimposta il ripasso…' }).click();
  await page.getByRole('button', { name: 'Continua' }).click();
  // Una sola conferma non basta: lo stato è ancora lì.
  await page.getByRole('button', { name: 'Annulla' }).last().click();
  await page.goto('/');
  await expect(page.getByTestId('due-total')).toContainText('Riconoscimento: 5');

  await page.goto('/impostazioni');
  await page.getByRole('button', { name: 'Reimposta il ripasso…' }).click();
  await page.getByRole('button', { name: 'Continua' }).click();
  await page.getByRole('button', { name: 'Sì, reimposta il ripasso' }).click();
  await expect(
    page.getByText('Ripasso reimpostato: 10 stati e 0 risposte azzerati.'),
  ).toBeVisible();

  await page.goto('/');
  await expect(page.getByTestId('due-total')).toContainText('Nessuno');
  await page.goto('/archivio');
  await expect(
    page.getByRole('list', { name: "Lemmi dell'archivio" }).getByRole('link'),
  ).toHaveCount(5);
});

test('Allenamento: una sola modalità, e le risposte contano per quella competenza', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 8,
    withStates: { count: 8, competencies: ['recognition'] },
  });
  await page.goto('/allenamento');
  for (const name of [
    'Recupero',
    'Ascolto',
    'Pinyin',
    'Frase con lacuna',
    'Scrittura —',
    'Scrittura \\(produzione\\)',
  ]) {
    await page.getByRole('checkbox', { name: new RegExp(`^${name}`) }).uncheck();
  }
  await page.getByRole('checkbox', { name: /^Riconoscimento/ }).check();
  await page.getByRole('link', { name: 'Inizia allenamento' }).click();
  for (let i = 0; i < 3; i++) {
    await expect(page.locator('.exercise[data-competency="recognition"]')).toBeVisible();
    await answerCurrent(page, 'Bene');
  }
  await expect(page.locator('.exercise[data-competency="recognition"]')).toBeVisible();
});
