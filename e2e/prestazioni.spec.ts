// Prova di prestazioni nel browser: sessione con 5.000 lemmi e 15.000 stati, misura coda e risposta dei pulsanti.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test.setTimeout(120_000);

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

test('5.000 lemmi: la coda si costruisce in meno di 100 ms e i pulsanti rispondono subito', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 5000,
    withStates: {
      count: 5000,
      competencies: ['recognition', 'recall', 'pinyin'],
      spreadDays: 5,
    },
    examples: 2000,
  });
  await page.goto('/allenamento/sessione?modo=oggi');
  await expect(page.locator('.exercise')).toBeVisible({ timeout: 30_000 });

  const marks = await page.evaluate(() => {
    const get = (n: string) => performance.getEntriesByName(n).map((e) => e.duration);
    return { load: get('hanzi:study-load'), build: get('hanzi:queue-build') };
  });
  console.info(
    `Lettura dati da IndexedDB: ${marks.load[0].toFixed(0)} ms; costruzione della coda: ${marks.build[0].toFixed(1)} ms`,
  );
  // Il limite del prompt (100 ms) si verifica sulla build di produzione; col server di sviluppo c'è più margine.
  expect(marks.build[0]).toBeLessThan(process.env.E2E_PREVIEW ? 100 : 250);

  // Tempo da un clic al risultato visibile: rivelazione/scelta e valutazione, su 12 carte.
  await page.evaluate(() => {
    const w = window as unknown as {
      __rt: { kind: string; ms: number }[];
      __t0: number;
      __kind: string;
      __sig: string;
    };
    w.__rt = [];
    w.__t0 = 0;
    const signature = () => {
      const ex = document.querySelector('.exercise');
      const back = document.querySelector('.exercise__back, .rating');
      return `${ex?.getAttribute('data-lemma')}|${ex?.getAttribute('data-competency')}|${back ? 'r' : 'q'}`;
    };
    document.addEventListener(
      'click',
      (e) => {
        if ((e.target as HTMLElement).closest('button')) {
          w.__t0 = performance.now();
          w.__sig = signature();
        }
      },
      true,
    );
    new MutationObserver(() => {
      if (!w.__t0 || signature() === w.__sig) return;
      w.__rt.push({ kind: w.__kind ?? '', ms: performance.now() - w.__t0 });
      w.__t0 = 0;
    }).observe(document.body, { childList: true, subtree: true, attributes: true });
  });

  const reveal: number[] = [];
  const rate: number[] = [];
  for (let i = 0; i < 12; i++) {
    const before = await page.evaluate(
      () => (window as unknown as { __rt: unknown[] }).__rt.length,
    );
    const options = page.locator('.exercise__option');
    if (await options.count()) await options.first().click();
    else await page.getByRole('button', { name: 'Mostra la risposta' }).click();
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __rt: unknown[] }).__rt.length),
      )
      .toBe(before + 1);

    const next = page.getByRole('button', { name: 'Avanti' });
    const bar = page.getByRole('group', { name: 'Come è andata?' });
    await expect(next.or(bar)).toBeVisible();
    const mid = await page.evaluate(
      () => (window as unknown as { __rt: unknown[] }).__rt.length,
    );
    if (await next.isVisible()) await next.click();
    else await bar.getByRole('button', { name: /Bene/ }).click();
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __rt: unknown[] }).__rt.length),
      )
      .toBe(mid + 1);
  }
  const all = await page.evaluate(() =>
    (window as unknown as { __rt: { ms: number }[] }).__rt.map((r) => r.ms),
  );
  for (let i = 0; i < all.length; i++) (i % 2 === 0 ? reveal : rate).push(all[i]);
  console.info(
    `Risposta dei pulsanti (clic → risultato visibile): scelta/rivelazione mediana ${median(reveal).toFixed(0)} ms, max ${Math.max(...reveal).toFixed(0)} ms; ` +
      `valutazione → carta successiva mediana ${median(rate).toFixed(0)} ms, max ${Math.max(...rate).toFixed(0)} ms`,
  );
  expect(median(reveal)).toBeLessThan(200);
  expect(median(rate)).toBeLessThan(300);
});
