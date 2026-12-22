// Test end-to-end dei bordi del telefono: con l'ora e la barra dei gesti sopra la pagina, comandi e titoli restano liberi.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

const TOP = 44;
const BOTTOM = 24;

for (const { name, width } of [
  { name: 'telefono', width: 390 },
  { name: 'tablet', width: 1024 },
])
  test(`${name}: niente sotto l'ora né sotto la barra dei gesti`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await seed(page, { lemmas: 0 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: TOP, bottom: BOTTOM },
    });
    await page.goto('/bozze');
    const header = page.locator('.shell__header');
    await expect(header).toBeVisible();
    const tops = await header
      .locator('a, button')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(tops.length).toBeGreaterThan(2);
    expect(Math.min(...tops)).toBeGreaterThanOrEqual(TOP);

    // L'intestazione resta ferma e copre la fascia dell'ora anche scorrendo.
    await page.evaluate(() => window.scrollTo(0, 400));
    expect((await header.boundingBox())!.y).toBe(0);
    const links = await page
      .locator('.nav a')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    expect(Math.max(...links.map((r) => r.bottom))).toBeLessThanOrEqual(844 - BOTTOM);
    expect(Math.min(...links.map((r) => r.top))).toBeGreaterThanOrEqual(TOP);
  });
