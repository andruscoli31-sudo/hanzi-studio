// Test end-to-end del catalogo di partenza (dati sintetici): griglia HSK, completamento delle bozze, scelta delle schede di grammatica.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('griglia HSK: una parola del catalogo entra già completa, con la sua frase', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/archivio/hsk');
  await page.getByRole('button', { name: '1', exact: true }).click();
  await page.locator('button.hsk-cell--missing[aria-label^="朋友:"]').click();
  await expect(page.getByRole('dialog')).toContainText('amic');
  await page.getByRole('button', { name: 'Studia', exact: true }).click();
  await expect(page.getByTestId('hsk-message')).toContainText('del catalogo');
  await page.locator('[data-state="added"][aria-label^="朋友:"]').click();
  await expect(page.getByText('她是我的朋友。').first()).toBeVisible();
  await page.goto('/bozze');
  await expect(page.getByTestId('draft-item')).toHaveCount(0);
});

test('lettura: parola salvata sul posto, pinyin dal pulsante in alto, lente e ritorno', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/archivio/catalogo?livello=1&tipo=dialoghi');
  await page.getByRole('link', { name: /去喝茶/ }).click();
  const article = page.locator('.catalog-reading');

  const header = page.locator('.shell__header .pinyin-toggle');
  await expect(article.locator('.catalog-reading__head')).toBeVisible();
  const shown = await article.locator('.pinyin').count();
  await header.click();
  await expect
    .poll(async () => (await article.locator('.pinyin').count()) === 0)
    .toBe(shown > 0);
  await header.click();

  await article.locator('.tap-word:not([data-saved])').first().click();
  const panel = page.getByTestId('reading-word');
  await panel.getByRole('button', { name: 'Salva parola' }).click();
  const save = page
    .getByTestId('add-panel')
    .getByRole('button', { name: /Salva|Aggiungi/ });
  if (await save.isVisible()) await save.click();
  await expect(panel).toContainText('in archivio');
  await panel.getByRole('button', { name: 'Chiudi' }).click();

  await page.getByRole('button', { name: 'Testo più grande' }).click();
  await expect(page.locator('.text-zoom output')).toHaveText('115%');

  await page.getByRole('button', { name: 'Apri nel lettore' }).click();
  await expect(page.locator('.text-zoom output')).toHaveText('115%');
  await page.getByRole('link', { name: /Torna al testo del catalogo/ }).click();
  await expect(article).toBeVisible();
});

test('Bozze: «Completa dal catalogo» mostra l’anteprima e poi riempie la parola', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/bozze');
  await page.getByPlaceholder('Aggiungi una parola cinese').fill('旅行');
  await page.getByRole('button', { name: '+ Aggiungi alle Bozze' }).click();
  await expect(page.getByTestId('draft-item')).toHaveCount(1);
  const box = page.getByTestId('catalog-completion');
  await box.getByRole('button', { name: 'Guarda cosa si può completare' }).click();
  await expect(box).toContainText('viaggiare');
  await expect(page.getByTestId('draft-item')).toHaveCount(1);
  await box.getByRole('button', { name: 'Completa 1 parola' }).click();
  await expect(box.getByRole('status')).toContainText('1 parola completata');
  await expect(page.getByTestId('draft-item')).toHaveCount(0);
});

test('grammatica: una scheda nuova entra in coda solo se la aggiungi allo studio', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  const queue = page.getByTestId('grammar-queue').getByRole('listitem');
  await page.goto('/allenamento/grammatica');
  await expect(queue).toHaveCount(12);
  await page.goto('/archivio/grammatica/gram-ma-domanda');
  await page.getByRole('button', { name: 'Aggiungi allo studio' }).click();
  await expect(page.getByRole('button', { name: 'Togli dallo studio' })).toBeVisible();
  await page.goto('/allenamento/grammatica');
  await expect(queue).toHaveCount(13);
});

test('archivio vuoto: dalla Home al livello, aggiunta di tutto il livello, piano di oggi nel limite', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'guardo il catalogo' }).click();
  await page.getByRole('link', { name: /HSK\s*1/ }).click();

  const words = page.getByTestId('catalog-word');
  await expect(words).toHaveCount(10);
  await expect(words.first()).toContainText('da verificare');
  // Una scelta sola, con la ricerca.
  await page.getByRole('searchbox').fill('pengyou');
  await expect(words).toHaveCount(1);
  await words.click();
  await page.getByRole('button', { name: 'Aggiungi', exact: true }).click();
  await expect(page.getByTestId('catalog-result')).toContainText('1 parola aggiunta');
  await expect(words).toContainText('in archivio');

  // Il resto del livello, con conferma.
  await page.getByRole('searchbox').fill('');
  await page.getByRole('button', { name: 'Aggiungi tutto il livello' }).click();
  await expect(page.getByText('al massimo 10 nuove al giorno')).toBeVisible();
  await page.getByRole('button', { name: 'Aggiungi 9 parole' }).click();
  await expect(page.getByTestId('catalog-result')).toContainText('9 parole aggiunte');
  await expect(
    page.getByRole('button', { name: 'Aggiungi tutto il livello' }),
  ).toHaveCount(0);
});

test('errori, dialoghi e lettore: la frase sbagliata è segnata, il testo si crea una volta sola', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/archivio');
  await page.getByRole('link', { name: 'Catalogo' }).click();
  await page.getByRole('button', { name: 'Errori tipici' }).click();
  const mistake = page.getByTestId('catalog-item').first();
  await expect(mistake).toContainText('Frase sbagliata');
  await expect(mistake).toContainText('Frase corretta');

  await page.getByRole('button', { name: 'Dialoghi' }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole('link', { name: /去喝茶/ }).click();
    await expect(page.getByText('Ti piace il tè?')).toHaveCount(0);
    await page.getByRole('button', { name: 'Traduzione' }).click();
    await expect(page.getByText('Ti piace il tè?')).toBeVisible();
    await page.getByRole('button', { name: 'Tutti i giorni' }).click();
    await expect(page.getByText('Giusto.')).toBeVisible();
    await page.getByRole('button', { name: 'Apri nel lettore' }).click();
    await expect(page).toHaveURL(/immersione\/testo\/catalogo-dia-hsk1-0001/);
    await page.goto('/archivio/catalogo?livello=1&tipo=dialoghi');
  }
  const texts = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const r = indexedDB.open('hanzi-studio');
        r.onsuccess = () => {
          const q = r.result.transaction('texts').objectStore('texts').count();
          q.onsuccess = () => resolve(q.result);
        };
      }),
  );
  expect(texts).toBe(1);
});
