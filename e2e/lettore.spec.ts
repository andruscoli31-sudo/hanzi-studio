import { completeMatchingIfShown } from './matching';
// Test end-to-end del lettore (fase 7a): nuovo testo, metadati, scheda laterale, pinyin per frase, pressione prolungata, testo proposto.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seed } from './seed';

/** Risponde alla scheda corrente senza scrivere. */
async function answerAny(page: Page) {
  await completeMatchingIfShown(page);
  const options = page.locator('.exercise__option');
  const competency = await page.locator('.exercise').getAttribute('data-competency');
  const bar = page.getByRole('group', { name: 'Come è andata?' });
  const next = page.getByRole('button', { name: 'Avanti' });
  if (
    competency === 'writing' &&
    !(await page.getByRole('button', { name: 'Non lo so' }).count())
  ) {
    // Pad classico: «Controlla» si attiva solo con un tratto; un tratto qualsiasi basta per chiudere l'esercizio.
    const check = page.getByRole('button', { name: 'Controlla' });
    // Si disegna sul foglio, portato in vista: la pagina può ancora assestarsi (font, tratti in arrivo).
    await expect(async () => {
      const canvas = page.locator('.writing canvas').first();
      await canvas.scrollIntoViewIfNeeded();
      const box = await canvas.boundingBox();
      if (!box) throw new Error('foglio di scrittura non visibile');
      await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.7, {
        steps: 5,
      });
      await page.mouse.up();
      await expect(check).toBeEnabled({ timeout: 500 });
    }).toPass({ timeout: 10_000 });
    await check.click();
    // «Conferma» chiude l'esercizio di scrittura; senza, il passo successivo è già la valutazione.
    const confirm = page.getByRole('button', { name: 'Conferma' });
    await expect(confirm.or(next).or(bar)).toBeVisible();
    if (await confirm.isVisible()) await confirm.click();
    await expect(next.or(bar)).toBeVisible();
    if (await next.isVisible()) await next.click();
    else await bar.getByRole('button', { name: /Bene/ }).click();
  } else if (competency === 'writing' || competency === 'production') {
    await page.getByRole('button', { name: 'Non lo so' }).click();
    await next.click();
  } else if (await options.count()) {
    await options.first().click();
    await expect(next.or(bar)).toBeVisible();
    if (await next.isVisible()) await next.click();
    else await bar.getByRole('button', { name: /Bene/ }).click();
  } else {
    await page.locator('.exercise__prompt').click();
    await bar.getByRole('button', { name: /Bene/ }).click();
  }
}

test('lettore: testo, metadati, scheda, pinyin per frase, aggiunta e proposta dopo il ripasso', async ({
  page,
}) => {
  // 4 lemmi (一 丁 丂 七, HSK 1–4) già studiati con stabilità 12 giorni.
  await seed(page, {
    lemmas: 4,
    withStates: { count: 4, competencies: ['recognition'] },
  });
  await page.goto('/immersione');
  await page.getByRole('link', { name: 'Nuovo testo' }).click();
  await page.getByLabel('Titolo', { exact: true }).fill('Prova');
  await page.getByLabel('Testo in cinese').fill('一丁丂七。上下。');
  await page.getByRole('button', { name: 'Salva il testo' }).click();
  await expect(page.getByRole('alert')).toContainText('fonte');
  await page.getByRole('textbox', { name: /^Fonte/ }).fill('scritto da me');
  await page.getByRole('button', { name: 'Salva il testo' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Prova' })).toBeVisible();
  await expect(page.getByTestId('meta-length')).toHaveText('6 caratteri');
  await expect(page.getByTestId('meta-known')).toHaveText('80%'); // 4 parole su 5 (上下 è una parola sola)
  // 上下 è una sola parola per jieba: una parola nuova, non due caratteri.
  await expect(page.getByTestId('meta-new')).toHaveText('1');
  await expect(page.getByTestId('meta-level')).toHaveText('HSK 4');

  const word = (w: string) => page.locator('.reader__text .word', { hasText: w }).first();
  await expect(word('一')).toHaveAttribute('data-knowledge', 'known');
  await expect(word('上')).toHaveAttribute('data-knowledge', 'unknown');

  // Tocco: scheda laterale, senza uscire dal testo.
  await word('一').click();
  await expect(page.getByTestId('word-panel')).toContainText('significato 0');
  await expect(page).toHaveURL(/\/immersione\/testo\//);
  await page.getByRole('button', { name: 'Chiudi' }).click();

  // Pinyin per frase: con il pinyin globale attivo, si spegne solo per la prima frase e poi si riaccende.
  const toggle = page.getByRole('button', { name: 'Pinyin della frase 1' });
  const rt = (n: number) => page.locator('.reader__sentence').nth(n).locator('rt');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(rt(0)).toHaveCount(0);
  await expect(rt(1).first()).toBeVisible();
  await toggle.click();
  await expect(rt(0).first()).toBeVisible();

  // Pressione prolungata: aggiunge 上 come «non ancora studiata».
  await word('上').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = await word('上').boundingBox();
  if (!box) throw new Error('parola non visibile');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await expect(page.getByTestId('add-panel')).toBeVisible();
  await page.getByLabel('Significato in italiano').fill('sopra');
  await page
    .getByRole('button', { name: 'Aggiungi all’archivio' })
    .or(page.getByRole('button', { name: "Aggiungi all'archivio" }))
    .click();
  await expect(page.getByText("aggiunta all'archivio")).toBeVisible();
  await expect(word('上')).toHaveAttribute('data-knowledge', 'new');

  // Modalità estensiva: scheda breve.
  await page.getByLabel('Estensiva').check();
  await word('丁').click();
  await expect(page.getByTestId('word-panel')).not.toContainText(
    'Apri la scheda completa',
  );

  // Dopo un ripasso, si propone il testo.
  await page.goto('/');
  await page.getByRole('link', { name: 'Continua ripasso' }).click();
  // La proposta sta nel riepilogo di fine sessione: «Termina» torna subito alla Home, quindi si risponde fino alla fine.
  for (let i = 0; i < 80; i++) {
    if (
      await page
        .getByRole('heading', { level: 1, name: 'Sessione terminata' })
        .isVisible()
    )
      break;
    await answerAny(page);
  }
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sessione terminata' }),
  ).toBeVisible();
  const suggestion = page.getByTestId('reading-suggestion');
  await expect(suggestion).toBeVisible();
  await suggestion.getByRole('link', { name: 'Leggi' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Prova' })).toBeVisible();
});
