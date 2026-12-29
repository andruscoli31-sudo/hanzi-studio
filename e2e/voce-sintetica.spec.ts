// Test end-to-end dell'ascolto con la voce del dispositivo: voce finta che arriva in ritardo, primo tocco, fonte salvata, voce mancante.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seed } from './seed';
import { fakeVoice } from './voce-sintetica-aiuto';

test.use({ viewport: { width: 390, height: 844 } });

const spoken = (page: Page) =>
  page.evaluate(() => (window as unknown as { spoken: { text: string }[] }).spoken);

test('una parola senza audio importato si esercita con la voce del dispositivo', async ({
  page,
}) => {
  await fakeVoice(page);
  await seed(page, {
    lemmas: 8,
    withStates: { count: 8, competencies: ['recognition'], dueOffsetMs: 5 * 86_400_000 },
  });
  await page.goto('/allenamento/ascolto');
  await expect(page.getByTestId('voice-ready')).toBeVisible();
  await page.getByRole('link', { name: "Inizia l'ascolto" }).click();

  const card = page.locator('.exercise[data-competency="listening"]');
  await expect(card.getByTestId('synthetic-player')).toContainText(
    'non è una registrazione',
  );
  // Nulla suona prima del primo tocco.
  expect(await spoken(page)).toEqual([]);
  await card.getByRole('button', { name: 'Ascolta' }).click();
  await expect.poll(async () => (await spoken(page)).length).toBe(1);
  await card.getByRole('button', { name: 'Più lento' }).click();
  const heard = await spoken(page);
  expect(heard[1].text).toBe(heard[0].text);

  // Risposta sbagliata: registrata subito, con la fonte «voce sintetica».
  const right = heard[0].text;
  await card.locator('.exercise__option').filter({ hasNotText: right }).first().click();
  await page.getByRole('button', { name: 'Avanti' }).click();
  // Dopo il primo tocco la carta successiva suona da sola.
  await expect.poll(async () => (await spoken(page)).length).toBe(3);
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
  expect(review[0]).toMatchObject({ competency: 'listening', audioSource: 'tts' });
});

test('senza voce cinese lo dice e spiega come installarla', async ({ page }) => {
  await seed(page, {
    lemmas: 3,
    withStates: { count: 3, competencies: ['recognition'], dueOffsetMs: 5 * 86_400_000 },
  });
  await page.goto('/allenamento/ascolto');
  await expect(page.getByTestId('voice-missing')).toContainText('Manca la voce cinese');
  await expect(
    page.getByTestId('voice-missing').getByRole('listitem').first(),
  ).toBeVisible();
  await page.getByRole('link', { name: "Inizia l'ascolto" }).click();
  await expect(page.locator('.exercise')).toHaveCount(0);
});
