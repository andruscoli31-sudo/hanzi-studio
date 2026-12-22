// Test end-to-end della grammatica (fase 7c): scheda in Archivio, sequenza di esercizi, errori nella cronologia.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seed } from './seed';

const grammarReviews = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<
        { structureId: string; rating: number; outcome: { errors: string[] } }[]
      >((resolve, reject) => {
        const r = indexedDB.open('hanzi-studio');
        r.onerror = () => reject(r.error);
        r.onsuccess = () => {
          const q = r.result
            .transaction('grammarReviews')
            .objectStore('grammarReviews')
            .getAll();
          q.onsuccess = () => resolve(q.result);
        };
      }),
  );

test('grammatica: scheda, quattro esercizi in sequenza, errori registrati', async ({
  page,
}) => {
  await seed(page, { lemmas: 1 });
  await page.goto('/archivio');
  await page.getByRole('link', { name: 'Grammatica' }).click();
  // Le 12 schede iniziali più quella di prova del catalogo sintetico.
  await expect(page.getByTestId('grammar-item')).toHaveCount(13);
  await page.getByRole('link', { name: /既然…就…/ }).click();

  // Scheda: pinyin sempre presente, «da verificare» con la fonte da controllare.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('既然…就…');
  await expect(page.getByText('Jìrán nǐ bù shūfu, jiù huí jiā xiūxi ba.')).toBeVisible();
  await expect(page.getByTestId('grammar-source')).toContainText('Da verificare');
  await expect(page.getByTestId('grammar-source')).toContainText('Li, C. N. & Thompson');
  await expect(page.getByTestId('grammar-lemmas')).toContainText('non è nell’archivio');
  await expect(page.getByText('Nessuna risposta finora.')).toBeVisible();

  await page.getByRole('link', { name: 'Esercitati su questa struttura' }).click();
  const section = page.locator('.grammar-practice');

  // 1. Riconoscimento: scelta sbagliata (就 prima del soggetto) → relazione logica.
  await expect(section).toHaveAttribute('data-step', 'recognition');
  await page.getByRole('button', { name: /既然你累了，就你休息吧/ }).click();
  await expect(page.getByTestId('step-result')).toHaveAttribute('data-correct', 'false');
  await expect(page.getByTestId('step-result')).toContainText('Relazione logica');
  await page.getByRole('button', { name: 'Avanti' }).click();

  // 2. Riordino giusto.
  await expect(section).toHaveAttribute('data-step', 'reorder');
  const pool = page.getByLabel('Segmenti');
  for (const s of ['既然', '你', '来了', '就', '多住', '几天吧']) {
    await pool.getByRole('button', { name: s, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Verifica' }).click();
  await expect(page.getByTestId('step-result')).toHaveAttribute('data-correct', 'true');
  await page.getByRole('button', { name: 'Avanti' }).click();

  // 3. Traduzione diversa da quelle previste: «da verificare», lo studente indica l'ordine sintattico.
  await expect(section).toHaveAttribute('data-step', 'translation');
  await page.getByLabel('La tua traduzione').fill('既然你有空，就来吧');
  await page.getByRole('button', { name: 'Verifica' }).click();
  await expect(page.getByTestId('translation-check')).toBeVisible();
  await page.getByRole('button', { name: 'Ordine sintattico' }).click();
  await expect(page.getByTestId('step-result')).toHaveAttribute('data-correct', 'false');
  await page.getByRole('button', { name: 'Avanti' }).click();

  // 4. Produzione libera: prima senza 就 (manca), poi la sequenza continua.
  await expect(section).toHaveAttribute('data-step', 'production');
  await page.getByLabel('La tua frase').fill('既然你累了，你就休息吧。');
  await page.getByRole('button', { name: 'Verifica' }).click();
  const check = page.getByTestId('self-check');
  for (const box of await check.getByRole('checkbox').all()) await box.check();
  await page.getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('step-result')).toHaveAttribute('data-correct', 'true');
  await page.getByRole('button', { name: 'Avanti' }).click();

  // Riepilogo: con errori il voto è «Di nuovo».
  await expect(page.getByTestId('grammar-summary')).toContainText('Di nuovo');
  await page.getByRole('button', { name: 'Registra' }).click();
  await expect(page.getByText('Registrato: Di nuovo.')).toBeVisible();

  const reviews = await grammarReviews(page);
  expect(reviews).toHaveLength(1);
  expect(reviews[0]).toMatchObject({ structureId: 'jiran-jiu', rating: 1 });
  expect(reviews[0].outcome.errors).toEqual(['logic', 'order']);

  // Cronologia nella scheda con le categorie di errore.
  await page.getByRole('link', { name: 'Apri la scheda' }).click();
  await expect(page.getByTestId('grammar-history')).toContainText(
    'Relazione logica, Ordine sintattico',
  );

  // Produzione con una parola mancante: errore senza autovalutazione.
  await page.goto('/allenamento/grammatica/suiran-danshi');
  await page.getByRole('button', { name: /虽然很累，但是我很高兴/ }).click();
  await page.getByRole('button', { name: 'Avanti' }).click();
  for (const s of ['虽然', '中文', '很难', '但是', '很有意思']) {
    await page
      .getByLabel('Segmenti')
      .getByRole('button', { name: s, exact: true })
      .click();
  }
  await page.getByRole('button', { name: 'Verifica' }).click();
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByLabel('La tua traduzione').fill('虽然下雨，但是我还是出去。');
  await page.getByRole('button', { name: 'Verifica' }).click();
  await expect(page.getByTestId('step-result')).toHaveAttribute('data-correct', 'true');
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByLabel('La tua frase').fill('虽然很难，我喜欢。');
  await page.getByRole('button', { name: 'Verifica' }).click();
  await expect(page.getByText('Manca: 但是/可是/但.')).toBeVisible();
  await expect(page.getByTestId('step-result')).toContainText('Relazione logica');
});
