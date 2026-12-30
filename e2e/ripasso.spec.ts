import { completeMatchingIfShown } from './matching';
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
  if (await completeMatchingIfShown(page)) return;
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
    await page.locator('.exercise__prompt').click();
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
  await expect(page.getByTestId('due-total')).toContainText('Riconoscimento: ');
  await expect(page.getByTestId('reason')).toContainText('ripassi in scadenza');
  await expect(page.getByTestId('new-available')).toContainText('4 da introdurre');
  await expect(page.getByTestId('cards-seen')).toHaveText('0');

  const promised = await page.locator('.home-hero__count').innerText();
  await page.getByRole('link', { name: 'Continua ripasso' }).click();
  await expect(page).toHaveURL(/\/allenamento\/sessione/);
  // Il numero della Home è quello della sessione.
  await expect(progress(page)).toContainText(`0/${promised}`);
  // Modalità immersiva: niente barra di navigazione durante gli esercizi.
  await expect(
    page.getByRole('navigation', { name: 'Navigazione principale' }),
  ).toHaveCount(0);

  const ratings = ['Bene', 'Facile', 'Difficile', 'Di nuovo', 'Bene', 'Bene'] as const;
  const modes = new Set<string>();
  for (let i = 0; i < ratings.length; i++) {
    await expect(progress(page)).toContainText(`${i}/`);
    modes.add((await page.locator('.exercise').getAttribute('data-competency')) ?? '');
    await answerCurrent(page, ratings[i]);
  }
  expect(modes.size).toBeGreaterThan(1); // le modalità si alternano
  await page.getByRole('button', { name: 'Termina' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('cards-seen')).toHaveText('6');
});

test('annulla l’ultima risposta con il pulsante e con Ctrl+Z', async ({ page }) => {
  await seed(page, {
    lemmas: 6,
    withStates: { count: 6, competencies: ['recognition'] },
  });
  await page.goto('/allenamento/sessione?modo=oggi');
  await expect(progress(page)).toContainText('0/');
  const undo = page.getByRole('button', { name: 'Annulla ultima risposta' });
  await expect(undo).toBeDisabled();

  const first = await page.locator('.exercise__hanzi').first().innerText();
  await answerCurrent(page, 'Bene');
  await expect(progress(page)).toContainText('1/');
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(progress(page)).toContainText('0/');
  await expect(page.getByText('Ultima risposta annullata.')).toBeVisible();
  // Lo stesso lemma torna in testa e lo stato è come prima della risposta.
  await expect(page.locator('.exercise__hanzi').first()).toHaveText(first);

  await answerCurrent(page, 'Facile');
  await expect(progress(page)).toContainText('1/');
  await page.keyboard.press('Control+z');
  await expect(progress(page)).toContainText('0/');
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
  await page.locator('.exercise__prompt').click();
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
  await expect(progress(page)).toContainText('0/');
  // La scheda si costruisce dopo il conteggio: si aspetta che ci sia prima di premere Spazio.
  await expect(page.locator('.exercise__hint')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('group', { name: 'Come è andata?' })).toBeVisible();
  await page.waitForTimeout(350); // il blocco anti doppio tasto
  await page.keyboard.press('3');
  await expect(progress(page)).toContainText('1/');
  await expect(page.locator('.exercise__hint')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('group', { name: 'Come è andata?' })).toBeVisible();
  await page.waitForTimeout(350);
  await page.keyboard.press('4');
  await expect(progress(page)).toContainText('2/');
});

test('il limite di nuovi lemmi al giorno è rispettato', async ({ page }) => {
  await seed(page, { lemmas: 12 });
  await page.goto('/impostazioni');
  const input = page.getByLabel('Parole nuove al giorno');
  await input.fill('3');
  await input.blur();
  await page.goto('/');
  await expect(page.getByTestId('new-available')).toContainText('3 da introdurre');

  await page.getByRole('link', { name: 'Continua ripasso' }).click();
  for (let i = 0; i < 3; i++) {
    await expect(progress(page)).toContainText(`${i}/3`);
    await answerCurrent(page, 'Bene');
  }
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sessione terminata' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Torna a Oggi' }).click();
  await expect(page.getByTestId('new-available')).toContainText('nessuna da introdurre');
  await expect(page.getByText('Oggi non c’è altro in scadenza')).toBeVisible();
});

test('il limite dei ripassi al giorno ferma la sessione, e si può continuare lo stesso', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 6,
    withStates: { count: 6, competencies: ['recognition'] },
    settings: { 'srs.competencies': ['recognition'], 'srs.newCardsPerDay': 0 },
  });
  await page.goto('/impostazioni');
  await page.getByLabel('Ripassi al giorno').fill('2');
  await page.getByLabel('Ripassi al giorno').blur();
  await page.goto('/');
  await expect(page.locator('.home-hero__count')).toHaveText('2');
  await page.getByRole('link', { name: 'Continua ripasso' }).click();
  for (let i = 0; i < 2; i++) {
    await expect(progress(page)).toContainText(`${i}/2`);
    await answerCurrent(page, 'Bene');
  }
  await page.getByRole('link', { name: 'Torna a Oggi' }).click();
  await expect(page.getByTestId('limit-reached')).toContainText('limite di ripassi');
  await page.goto('/allenamento/sessione?modo=oggi');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Limite di oggi raggiunto',
  );
  await page.getByRole('link', { name: 'Continua lo stesso' }).click();
  await expect(progress(page)).toContainText('0/4');
});

test('impostazioni del ripasso: swipe acceso di default e modificabile; il reset chiede due conferme e lascia l’archivio', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 5,
    withStates: { count: 5, competencies: ['recognition', 'recall'] },
  });
  await page.goto('/impostazioni');
  await expect(page.getByLabel('Attiva lo swipe sul telefono')).toBeChecked();
  await page.locator('details[data-sec="ges"] > summary').click();
  await expect(page.getByLabel('Gesto: trascina verso destra in alto')).toHaveValue('4');
  await page.getByLabel('Gesto: trascina verso destra in alto').selectOption('2');
  await page.getByLabel('Attiva lo swipe sul telefono').uncheck();
  // Il cambio è mostrato subito e salvato in sottofondo: si aspetta che sia scritto prima di ricaricare.
  await page.waitForFunction(
    () =>
      new Promise<boolean>((resolve) => {
        const req = indexedDB.open('hanzi-studio');
        req.onsuccess = () => {
          const get = req.result
            .transaction('settings')
            .objectStore('settings')
            .get('srs.enableSwipe');
          get.onsuccess = () => {
            req.result.close();
            resolve(get.result?.value === false);
          };
          get.onerror = () => resolve(false);
        };
        req.onerror = () => resolve(false);
      }),
  );
  await page.reload();
  await expect(page.getByLabel('Attiva lo swipe sul telefono')).not.toBeChecked();
  await page.getByLabel('Attiva lo swipe sul telefono').check();
  await expect(page.getByLabel('Gesto: trascina verso destra in alto')).toHaveValue('2');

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
  // Nessun ripasso resta in programma: le parole tornano nuove.
  await expect(page.getByTestId('reason')).toHaveText('Include parole nuove.');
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

/** Apre una sessione di riconoscimento con carte già studiate (scadute). */
async function openRecognition(page: Page, lemmas = 6) {
  await seed(page, {
    lemmas,
    withStates: { count: lemmas, competencies: ['recognition'] },
  });
  await page.goto('/allenamento/sessione?modo=allenamento&c=recognition&nuovi=0');
  await expect(page.locator('.exercise__hint')).toBeVisible();
}

test('R1: giro, voto e carta successiva in meno di 200 ms dal tocco', async ({
  page,
}) => {
  await openRecognition(page, 8);
  // Il tempo parte al tocco di voto e finisce quando la carta successiva è sullo schermo.
  await page.evaluate(() => {
    const w = window as unknown as { __r1: number[]; __t0: number; __from: string };
    w.__r1 = [];
    new MutationObserver(() => {
      const now = document.querySelector('.exercise')?.getAttribute('data-lemma') ?? '';
      if (w.__t0 && now && now !== w.__from) {
        w.__r1.push(performance.now() - w.__t0);
        w.__t0 = 0;
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true });
  });
  for (let i = 0; i < 5; i++) {
    const from = await page.locator('.exercise').getAttribute('data-lemma');
    await page.locator('.exercise__prompt').click(); // un tocco gira la carta
    const bar = page.getByRole('group', { name: 'Come è andata?' });
    await expect(bar).toBeVisible();
    await page.evaluate((f) => {
      const w = window as unknown as { __t0: number; __from: string };
      w.__from = f ?? '';
      w.__t0 = performance.now();
    }, from);
    await bar.getByRole('button', { name: /Bene/ }).click();
    await expect
      .poll(() =>
        page.evaluate(() => (window as never as { __r1: number[] }).__r1.length),
      )
      .toBe(i + 1);
  }
  const times = await page.evaluate(() => (window as never as { __r1: number[] }).__r1);
  console.info(
    `R1: voto → carta successiva: ${times.map((t) => t.toFixed(0)).join(', ')} ms`,
  );
  for (const t of times) expect(t).toBeLessThan(200);
});

test('R1: swipe diagonale (destra-basso = Bene) e tastiera (Z annulla, Invio gira)', async ({
  page,
}) => {
  await openRecognition(page);
  await page.locator('.exercise__prompt').click();
  await expect(page.getByRole('group', { name: 'Come è andata?' })).toBeVisible();
  // Lo swipe parte solo quando i gestori sulla carta sono di nuovo attivi dopo il giro.
  await page.waitForTimeout(150);
  const box = (await page.locator('.session__card').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + 20;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 40, { steps: 3 });
  await page.mouse.move(x + 120, y + 80, { steps: 3 });
  await page.mouse.up();
  await expect(progress(page)).toContainText('1/');
  // Dopo lo swipe col mouse la carta nuova non si gira da sola.
  await expect(page.getByRole('group', { name: 'Come è andata?' })).toHaveCount(0);

  await page.keyboard.press('z');
  await expect(progress(page)).toContainText('0/');
  // Dopo l'annullamento la carta può essere ancora in aggiornamento: Invio si ripete finché gira.
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(page.getByRole('group', { name: 'Come è andata?' })).toBeVisible({
      timeout: 500,
    });
  }).toPass();
  // Mentre l'annullamento è in corso la tastiera è occupata: il tasto «1» si ripete finché conta.
  await expect(async () => {
    await page.keyboard.press('1');
    await expect(progress(page)).toContainText('1/', { timeout: 500 });
  }).toPass();
  await page.keyboard.press('Backspace');
  await expect(progress(page)).toContainText('0/');
});
