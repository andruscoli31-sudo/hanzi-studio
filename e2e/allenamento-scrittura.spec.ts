// Test end-to-end della scrittura dei caratteri: risposta non valida non applicata, risposta valida, esercizio avviato.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('la risposta dell AI va letta per ID: se manca un blocco nulla viene applicato, con una risposta giusta si avvia l esercizio', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/allenamento/scrittura');
  await page.getByRole('button', { name: "Crea l'esercizio" }).click();

  const words = await page.locator('ol li .hanzi').allTextContents();
  expect(words).toHaveLength(3);

  await page
    .getByLabel("Risposta dell'AI")
    .fill('ID: 1\nTESTO: 我是' + words[0] + '。\nPINYIN: wǒ shì.\nTRADUZIONE: Sono.');
  await page.getByRole('button', { name: 'Controlla la risposta' }).click();
  await expect(page.getByRole('alert')).toContainText('nulla è stato salvato');

  await page.getByRole('button', { name: 'Torna a incollare la risposta' }).click();
  const blocks = words
    .map((w, i) => `ID: ${i + 1}\nTESTO: 我是${w}。\nPINYIN: wǒ shì.\nTRADUZIONE: Sono.`)
    .join('\n\n');
  await page.getByLabel("Risposta dell'AI").fill(blocks);
  await page.getByRole('button', { name: 'Controlla la risposta' }).click();
  await page.getByRole('button', { name: 'Inizia esercizio' }).click();
  await expect(page.getByTestId('writing-blank')).toContainText('＿＿');
});

test('con il formato a sezioni numerate, un numero mancante è segnalato e nulla viene accoppiato in ordine', async ({
  page,
}) => {
  await seed(page, { lemmas: 3 });
  await page.goto('/allenamento/scrittura');
  await page.getByRole('button', { name: "Crea l'esercizio" }).click();
  const words = await page.locator('ol li .hanzi').allTextContents();
  const text = [
    'TESTO:',
    ...words.map((w, i) => `${i + 1}. 我是${w}。`),
    'PINYIN:',
    '1. wǒ shì.',
    '3. wǒ shì.',
  ].join('\n');
  await page.getByLabel("Risposta dell'AI").fill(text);
  await page.getByRole('button', { name: 'Controlla la risposta' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('frase 2: manca il pinyin 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inizia esercizio' })).toHaveCount(0);
});
