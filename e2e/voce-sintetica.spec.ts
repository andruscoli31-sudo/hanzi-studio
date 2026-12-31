// Test end-to-end dell'ascolto con la voce del dispositivo: voce finta che arriva in ritardo, primo tocco, fonte salvata, voce mancante.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seed } from './seed';
import { fakeVoice } from './voce-sintetica-aiuto';

test.use({ viewport: { width: 390, height: 844 } });

const spoken = (page: Page) =>
  page.evaluate(() => (window as unknown as { spoken: { text: string }[] }).spoken);

test('nell’ascolto entrano solo le parole con una registrazione, mai la voce del dispositivo', async ({
  page,
}) => {
  await fakeVoice(page);
  // Delle 8 parole inserite solo 4 hanno una registrazione: un file vero servito al posto loro.
  const recorded = Array.from({ length: 4 }, (_, i) => String.fromCodePoint(0x4e00 + i));
  await page.route('**/voci/indice.json', (route) =>
    route.fulfill({ json: { persona: recorded, generate: [], letture: {} } }),
  );
  const played: string[] = [];
  await page.route('**/voci/*.mp3', (route) => {
    played.push(decodeURIComponent(route.request().url().split('/').pop()!.slice(0, -4)));
    return route.fulfill({ path: 'public/voci/朋友.mp3', contentType: 'audio/mpeg' });
  });
  await seed(page, {
    lemmas: 8,
    withStates: { count: 8, competencies: ['recognition'], dueOffsetMs: 5 * 86_400_000 },
  });
  await page.goto('/allenamento/ascolto');
  await page.getByRole('link', { name: "Inizia l'ascolto" }).click();

  const card = page.locator('.exercise[data-competency="listening"]');
  await expect(card.getByTestId('synthetic-player')).toContainText(
    'Voce di una persona (registrazione)',
  );
  await expect.poll(() => played.length).toBeGreaterThan(0);
  expect(recorded).toContain(played[0]);

  // Risposta sbagliata: registrata subito, con la fonte «registrazione».
  await card
    .locator('.exercise__option')
    .filter({ hasNotText: played[0] })
    .first()
    .click();
  await page.getByRole('button', { name: 'Avanti' }).click();
  const review = await page.evaluate(
    () =>
      new Promise<{ audioSource?: string; competency: string }[]>((resolve) => {
        const r = indexedDB.open('hanzi-studio');
        r.onsuccess = () => {
          const q = r.result.transaction('reviews').objectStore('reviews').getAll();
          q.onsuccess = () => resolve(q.result);
        };
      }),
  );
  expect(review).toHaveLength(1);
  expect(review[0]).toMatchObject({ competency: 'listening', audioSource: 'recorded' });
  expect(await spoken(page)).toEqual([]);
});

test('senza voce cinese lo dice e spiega come installarla', async ({ page }) => {
  await seed(page, {
    lemmas: 3,
    withStates: { count: 3, competencies: ['recognition'], dueOffsetMs: 5 * 86_400_000 },
  });
  await page.goto('/allenamento/ascolto');
  await expect(page.getByTestId('voice-missing')).toContainText('manca o non si sente');
  await expect(
    page.getByTestId('voice-missing').getByRole('listitem').first(),
  ).toBeVisible();
  await page.getByRole('link', { name: "Inizia l'ascolto" }).click();
  await expect(page.locator('.exercise')).toHaveCount(0);
});

test('riproduzione automatica: sul retro, e sul fronte senza svelare la risposta', async ({
  page,
}) => {
  await fakeVoice(page);
  await seed(page, {
    lemmas: 2,
    withStates: { count: 2, competencies: ['recognition'] },
    settings: { 'srs.competencies': ['recognition'], 'ui.settings.autoplay': 'back' },
  });
  await page
    .getByRole('link', { name: /ripasso/i })
    .first()
    .click();
  const hanzi = page.locator('.exercise__hanzi');
  await expect(hanzi).toBeVisible();
  const word = await hanzi.innerText();
  await page.waitForTimeout(300);
  expect(await spoken(page)).toEqual([]);
  await hanzi.click();
  await expect.poll(async () => (await spoken(page)).map((s) => s.text)).toEqual([word]);
  // Carta successiva: di nuovo silenzio finché non si gira.
  await page.getByRole('button', { name: /^Bene/ }).click();
  await expect(hanzi).not.toHaveText(word);
  const second = await hanzi.innerText();
  await hanzi.click();
  await expect
    .poll(async () => (await spoken(page)).map((s) => s.text))
    .toEqual([word, second]);
});

test('prova guidata: se non si sente passa a un altro modo e lo ricorda', async ({
  page,
}) => {
  await fakeVoice(page);
  await page.goto('/allenamento/ascolto');
  const check = page.getByTestId('voice-check');
  await check.getByRole('button', { name: 'Prova la voce' }).click();
  await expect(check).toContainText('Prova 1 di 2');
  await check.getByRole('button', { name: 'No, prova un altro modo' }).click();
  await expect(check).toContainText('Prova 2 di 2');
  await check.getByRole('button', { name: 'Sì, l’ho sentita' }).click();
  await expect(check).toContainText('d’ora in poi');
  expect(await page.evaluate(() => localStorage.getItem('hanzi-studio.voce'))).toBe(
    '{"voice":null,"lang":"zh-CN"}',
  );
  // Se nessun modo funziona: che cosa controllare e i dettagli da copiare.
  await check.getByRole('button', { name: 'Prova la voce' }).click();
  await check.getByRole('button', { name: 'No, prova un altro modo' }).click();
  await check.getByRole('button', { name: 'No, prova un altro modo' }).click();
  // Due confronti trovano la causa: i suoni e l'italiano si sentono, il cinese no.
  await check.getByRole('button', { name: 'Suona tre note' }).click();
  await check.getByRole('button', { name: 'Sì, si sente' }).click();
  await expect(check).toContainText('la voce italiana');
  await check.getByRole('button', { name: 'Sì, si sente' }).click();
  await expect(check).toContainText('mancano i dati della voce cinese');
  await expect(check.getByRole('button', { name: 'Copia i dettagli' })).toBeVisible();
  // Voce muta: l'app lo ricorda e non la propone più per l'ascolto.
  expect(await page.evaluate(() => localStorage.getItem('hanzi-studio.voce-muta'))).toBe(
    '1',
  );
});
