// Test end-to-end: le voci di Aspetto e Audio cambiano davvero la pagina, e i filtri dell'Archivio si leggono.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('caratteri sulla carta, colori dei toni, animazioni e suoni hanno effetto e restano', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 2,
    withStates: { count: 2, competencies: ['recognition'] },
    settings: { 'srs.competencies': ['recognition'] },
  });
  const size = () =>
    page
      .locator('.exercise__hanzi')
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  await page.goto('/allenamento/sessione?modo=oggi');
  const before = await size();

  await page.goto('/impostazioni');
  await page.locator('details[data-sec="asp"] > summary').click();
  await page.getByLabel('Dimensione dei caratteri cinesi sulla carta').fill('1.5');
  await page.getByLabel('Colori dei toni nel pinyin').selectOption('off');
  await page.getByLabel('Animazioni', { exact: true }).selectOption('ridotte');
  await page.locator('details[data-sec="aud"] > summary').click();
  await page
    .locator('.settings-row', { hasText: 'Suoni' })
    .getByRole('checkbox')
    .uncheck();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-tones', 'off');
  await expect(html).toHaveAttribute('data-motion', 'ridotte');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('hanzi.uiSounds')))
    .not.toBeNull();

  await page.goto('/allenamento/sessione?modo=oggi');
  await expect(html).toHaveAttribute('data-motion', 'ridotte');
  await expect.poll(size).toBeCloseTo(before * 1.5, 0);
  await page.locator('.exercise__prompt').click();
  const tone = page.locator('.exercise__pinyin [class^="tone-"]').first();
  const same = await tone.evaluate(
    (el) => getComputedStyle(el).color === getComputedStyle(el.parentElement!).color,
  );
  expect(same).toBe(true);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`Archivio: ricerca e filtri si leggono (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await seed(page, { lemmas: 3 });
    await page.goto('/archivio');
    for (const selector of ['.search-panel .field__label', '.filters-box summary']) {
      const ratio = await page
        .locator(selector)
        .first()
        .evaluate((el) => {
          const lum = (c: string) => {
            const [r, g, b] = c
              .match(/[\d.]+/g)!
              .slice(0, 3)
              .map((x) => Number(x) / 255)
              .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const a = lum(getComputedStyle(el).color);
          const b = lum(getComputedStyle(document.body).backgroundColor);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        });
      expect(ratio, selector).toBeGreaterThan(4.5);
    }
  });
}
