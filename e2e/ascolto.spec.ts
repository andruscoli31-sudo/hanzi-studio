// Test end-to-end dell'ascolto (fase 7b): import con fonte e licenza di un tono sintetico generato qui, lettore, dettato.
// Nessuna registrazione reale: il file audio è un'onda sinusoidale creata dal test.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seed } from './seed';

/** WAV PCM mono a 16 bit con un tono sinusoidale (sintetico, mai una voce). */
function toneWav(seconds = 0.6, freq = 440, rate = 8000): Buffer {
  const samples = Math.round(seconds * rate);
  const data = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) {
    data.writeInt16LE(
      Math.round(Math.sin((2 * Math.PI * freq * i) / rate) * 12000),
      i * 2,
    );
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const reviewsOf = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<
        {
          competency: string;
          audioSource?: string;
          listening?: { errorKind?: string; correct: boolean };
        }[]
      >((resolve, reject) => {
        const r = indexedDB.open('hanzi-studio');
        r.onerror = () => reject(r.error);
        r.onsuccess = () => {
          const q = r.result.transaction('reviews').objectStore('reviews').getAll();
          q.onsuccess = () => resolve(q.result);
        };
      }),
  );

test('ascolto: import con fonte e licenza, lettore, dettato, lemma senza audio', async ({
  page,
}) => {
  // 3 lemmi (一 shū, 丁 rén, 丂 dà); ascolto già provato (3 ripassi) per i primi due: tocca al dettato.
  await seed(page, {
    lemmas: 3,
    withStates: { count: 2, competencies: ['recognition', 'listening'] },
  });
  await page.goto('/allenamento');
  await page.getByRole('link', { name: "Apri l'area Ascolto" }).click();
  await expect(page.getByRole('heading', { name: 'Lemmi senza audio: 3' })).toBeVisible();

  await page.getByLabel('File audio (mp3, m4a, ogg, wav)').setInputFiles([
    { name: '一.wav', mimeType: 'audio/wav', buffer: toneWav() },
    { name: 'clip_0001.wav', mimeType: 'audio/wav', buffer: toneWav(0.6, 660) },
  ]);
  await expect(page.getByTestId('match-0')).toContainText('→ lemma 一');
  await expect(page.getByTestId('match-1')).toContainText('Nessuna corrispondenza');
  await page.getByLabel(/Abbina «clip_0001.wav»/).fill('丁');
  await expect(page.getByTestId('match-1')).toContainText('→ lemma 丁');

  // Senza fonte e licenza non si importa.
  await page.getByRole('button', { name: 'Importa', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('fonte');
  await page
    .getByRole('textbox', { name: /^Fonte/ })
    .fill('Tono sintetico generato dal test');
  await page.getByLabel('Licenza').selectOption('own');
  await page.getByRole('button', { name: 'Importa', exact: true }).click();
  await expect(page.getByText('Importati 2 file')).toBeVisible();
  await expect(page.getByTestId('audio-item')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'Lemmi senza audio: 1' })).toBeVisible();
  await expect(page.getByTestId('audio-usage')).toContainText('2 file audio');

  // Lettore: velocità 0,7, riproduzione e pausa.
  const player = page.getByTestId('audio-item').first();
  await player.getByRole('slider').fill('0.7');
  await expect(player.getByText('Velocità 0,7×')).toBeVisible();
  await player.getByRole('button', { name: 'Ascolta' }).click();
  await expect
    .poll(() =>
      player
        .getByTestId('player-audio')
        .evaluate((a: HTMLAudioElement) => a.playbackRate),
    )
    .toBe(0.7);
  await player.getByRole('checkbox', { name: /Ripeti di continuo/ }).check();
  await expect
    .poll(() =>
      player.getByTestId('player-audio').evaluate((a: HTMLAudioElement) => a.loop),
    )
    .toBe(true);

  // Dettato: la prima risposta giusta (pinyin), la seconda con il tono sbagliato.
  await page.getByRole('link', { name: "Inizia l'ascolto" }).click();
  const pinyinOf: Record<string, string> = {
    'lemma-00000': 'shu1',
    'lemma-00001': 'ren2',
  };
  const wrongTone: Record<string, string> = {
    'lemma-00000': 'shu4',
    'lemma-00001': 'ren4',
  };
  let previous = '';
  for (const right of [true, false]) {
    const card = page.locator('.exercise[data-competency="listening"]');
    await expect(card.locator('[data-listening="dictation"]')).toBeVisible();
    // Si aspetta la scheda nuova (la precedente resta visibile fino al voto).
    await expect(card).not.toHaveAttribute('data-lemma', previous || 'nessuno');
    await expect(page.getByLabel(/Scrivi la parola che senti/)).toBeEditable();
    const id = (await card.getAttribute('data-lemma')) ?? '';
    previous = id;
    await page
      .getByLabel(/Scrivi la parola che senti/)
      .fill(right ? pinyinOf[id] : wrongTone[id]);
    await page.getByRole('button', { name: 'Verifica' }).click();
    const result = page.getByTestId('dictation-result');
    if (right) {
      await expect(result).toHaveAttribute('data-correct', 'true');
      await page
        .getByRole('group', { name: 'Come è andata?' })
        .getByRole('button', { name: /Bene/ })
        .click();
    } else {
      await expect(result).toHaveAttribute('data-error', 'tone');
      await expect(result).toContainText('Confusione tonale');
      await page.getByRole('button', { name: 'Avanti' }).click();
    }
  }
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sessione terminata' }),
  ).toBeVisible();
  const listening = (await reviewsOf(page)).filter((r) => r.competency === 'listening');
  expect(listening.map((r) => r.listening?.errorKind ?? 'ok').sort()).toEqual([
    'ok',
    'tone',
  ]);
  expect(listening.map((r) => r.audioSource)).toEqual(['imported', 'imported']);

  // Il lemma senza audio lo dice chiaramente.
  await page.goto('/archivio/lemma/lemma-00002');
  await expect(page.getByTestId('no-audio').first()).toContainText(
    'Questo lemma non ha audio',
  );
});
