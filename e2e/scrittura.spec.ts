// Test end-to-end della scrittura a mano: tratti disegnati col mouse su hanzi-writer vero, feedback e stato di ripasso.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { seed } from './seed';

const SIZE = 260;
const PADDING = 12;

const medians = (char: string): number[][][] =>
  JSON.parse(readFileSync(`node_modules/hanzi-writer-data/${char}.json`, 'utf-8'))
    .medians;

/** Disegna i tratti indicati col mouse, convertendo le coordinate del carattere in quelle dello schermo. */
async function draw(page: Page, strokes: number[][][]) {
  // Il riquadro può finire sotto la piega (con la barra dei filtri): si porta in vista prima di misurarlo.
  const area = page.getByTestId('writing-area').locator('svg');
  await area.scrollIntoViewIfNeeded();
  const box = (await area.boundingBox())!;
  const eff = SIZE - 2 * PADDING;
  const scale = eff / 1024;
  const xOffset = PADDING;
  const yOffset = 124 * scale + PADDING;
  const at = ([x, y]: number[]) => ({
    x: box.x + xOffset + x * scale,
    y: box.y + SIZE - yOffset - y * scale,
  });
  for (const stroke of strokes) {
    const pts = stroke.map(at);
    await page.mouse.move(pts[0].x, pts[0].y);
    await page.mouse.down();
    for (const p of pts.slice(1)) await page.mouse.move(p.x, p.y, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(150);
  }
}

/** Il seed crea il lemma i con il carattere U+4E00+i e il significato «significato i». */
async function currentChar(page: Page): Promise<string> {
  const text = await page.locator('.exercise__meaning--big').innerText();
  const i = Number(/significato (\d+)/.exec(text)![1]);
  return String.fromCodePoint(0x4e00 + i);
}

test('scrittura: tratti giusti → corretto e voto; ordine sbagliato → errore grafico, riferimento e Again', async ({
  page,
}) => {
  // Questi test coprono la modalità a tratti (hanzi-writer); la classica ha i suoi test.
  await page.addInitScript(() => window.localStorage.setItem('writing.mode', 'strokes'));
  // 一 (un tratto) e 丁 (due tratti), con lo stato di scrittura già scaduto.
  await seed(page, { lemmas: 2, withStates: { count: 2, competencies: ['writing'] } });
  await page.goto('/allenamento/sessione?modo=allenamento&c=writing&nuovi=0');
  const pad = page.getByTestId('writing-pad');
  await expect(pad).toBeVisible();
  // Pinyin nascosto nella domanda.
  await expect(page.locator('.exercise .pinyin')).toHaveCount(0);

  // 一 si scrive giusto (corretto, si sceglie il voto); 丁 con il secondo tratto per primo (errore di ordine).
  // L'ordine della coda non è fisso: si guarda quale carattere è in testa.
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('.session__progress')).toContainText(`${i}/`);
    const char = await currentChar(page);
    const m = medians(char);
    if (m.length === 1) {
      await draw(page, m);
      await expect(page.getByTestId('writing-result')).toContainText('Corretto');
      await expect(page.getByTestId('writing-time')).toContainText(
        /Riconoscimento: [\d.]+ ms/,
      );
      await page
        .getByRole('group', { name: 'Come è andata?' })
        .getByRole('button', { name: /Bene/ })
        .click();
    } else {
      await draw(page, [m[1]]);
      await expect(page.locator('.writing__status')).toContainText('errore di ordine');
      await page.getByRole('button', { name: 'Non lo so' }).click();
      await expect(page.getByTestId('writing-result')).toContainText('Sbagliato');
      await expect(page.getByTestId('writing-result')).toContainText('errore grafico');
      await expect(page.locator('.session__feedback')).toContainText(
        `Il carattere corretto è ${char}`,
      );
      await expect(page.locator('.writing__ref-box svg')).toBeVisible();
      await page.getByRole('button', { name: 'Avanti' }).click();
    }
  }

  // Stato di ripasso: due risposte di scrittura, con l'esito e senza tratti salvati.
  const saved = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const all = <T>(store: string) =>
      new Promise<T[]>((resolve) => {
        const q = db.transaction(store).objectStore(store).getAll();
        q.onsuccess = () => resolve(q.result as T[]);
      });
    const reviews = await all<{ competency: string; rating: number; writing?: unknown }>(
      'reviews',
    );
    return reviews.filter((r) => r.competency === 'writing');
  });
  expect(saved).toHaveLength(2);
  expect(saved.map((r) => r.rating).sort()).toEqual([1, 3]);
  expect(saved.every((r) => r.writing)).toBe(true);
  expect(JSON.stringify(saved)).not.toMatch(/points|pathString/);
});

test('tempi: riconoscimento con CPU rallentata 4× (come un telefono di fascia media)', async ({
  page,
}) => {
  await page.addInitScript(() => window.localStorage.setItem('writing.mode', 'strokes'));
  await seed(page, { lemmas: 2, withStates: { count: 2, competencies: ['writing'] } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('/allenamento/sessione?modo=allenamento&c=writing&nuovi=0');
  await expect(page.getByTestId('writing-pad')).toBeVisible();
  const char = await currentChar(page);
  const m = medians(char);
  const t0 = Date.now();
  await draw(page, m);
  await expect(page.getByTestId('writing-result')).toContainText('Corretto');
  // Il tempo misurato dall'app: ordinamento dei candidati sui caratteri dell'archivio.
  const text = await page.getByTestId('writing-time').innerText();
  const ms = Number(/([\d.]+) ms/.exec(text)![1]);
  console.info(
    `Scrittura ${char} (${m.length} tratti), CPU 4×: riconoscimento ${ms} ms; ` +
      `dal primo tratto al risultato ${Date.now() - t0} ms (comprese le pause del test)`,
  );
  expect(ms).toBeLessThan(1000);
});
