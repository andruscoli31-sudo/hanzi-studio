// La mascotte nell'app: fascia in Home, tuffo, monete a fine sessione una volta sola, forma nuova festeggiata una volta sola.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { growMascot, pondOn } from './pond';
import { seed } from './seed';

test.use({ viewport: { width: 390, height: 844 } });

/** Due carte in scadenza e un piano del giorno breve, per finirlo in pochi tocchi. */
async function shortPlan(page: Page): Promise<void> {
  await seed(page, {
    legend: true,
    lemmas: 3,
    withStates: { count: 2, competencies: ['recognition'] },
    settings: { 'srs.competencies': ['recognition'], 'srs.newCardsPerDay': 0 },
  });
  await page.getByTestId('legend').getByRole('button', { name: 'Salta' }).click();
  // La leggenda si chiude quando la carpa è salvata: prima non si lascia la pagina.
  await expect(page.getByTestId('legend')).toHaveCount(0);
  await expect(page.getByTestId('day-goals')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction('dailyPlans', 'readwrite');
    const all = tx.objectStore('dailyPlans').getAll();
    all.onsuccess = () =>
      tx.objectStore('dailyPlans').put({
        ...all.result[0],
        goals: [
          { kind: 'review', target: 2 },
          { kind: 'competency', competency: 'recognition', target: 1 },
          { kind: 'competency', competency: 'recognition', target: 2 },
        ],
        done: [null, null, null],
      });
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  });
  await page.reload();
}

async function answerTwo(page: Page): Promise<void> {
  await page.locator('.home-hero__cta').click();
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('.session__progress')).toContainText(`${i}/`);
    await page.locator('.exercise__prompt').click();
    await page
      .getByRole('group', { name: 'Come è andata?' })
      .getByRole('button', { name: /Bene/ })
      .click();
  }
}

test('tre obiettivi: quarantacinque monete, una volta sola', async ({ page }) => {
  await pondOn(page);
  await shortPlan(page);
  const band = page.getByTestId('home-pond');
  await expect(band.getByTestId('balance')).toContainText('100');
  // Con la fascia, il numero e il pulsante per iniziare restano senza scorrere.
  await expect(page.locator('.home-hero__count')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.home-hero__cta')).toBeInViewport({ ratio: 1 });

  await answerTwo(page);
  await expect(page.getByTestId('session-coins').locator('li')).toHaveCount(4);
  await page.getByRole('link', { name: 'Torna a Oggi' }).click();
  await expect(band.getByTestId('balance')).toContainText('145');
  await page.reload();
  await page.waitForTimeout(1800);
  await expect(band.getByTestId('balance')).toContainText('145');
  await band.getByRole('link', { name: /Apri lo stagno/ }).click();
  await expect(page).toHaveURL(/\/stagno$/);
});

test('spenta: niente mascotte e monete, ma si accumulano', async ({ page }) => {
  await pondOn(page);
  await shortPlan(page);
  await page.goto('/impostazioni');
  await page.locator('[data-sec="asp"] summary').click();
  await page.getByRole('checkbox', { name: 'Mascotte e monete' }).click();
  await page.goto('/');
  await expect(page.getByTestId('day-goals')).toBeVisible();
  await expect(page.getByTestId('home-pond')).toHaveCount(0);
  await expect(page.locator('.coins')).toHaveCount(0);
  await answerTwo(page);
  await expect(page.getByTestId('summary-seen')).toHaveText('2');
  await expect(page.getByTestId('session-pond')).toHaveCount(0);
  await page.getByRole('link', { name: 'Torna a Oggi' }).click();
  await page.goto('/impostazioni');
  await page.locator('[data-sec="asp"] summary').click();
  await page.getByRole('checkbox', { name: 'Mascotte e monete' }).click();
  await page.goto('/');
  await expect(page.getByTestId('balance')).toContainText('145');
});

test('una forma nuova si festeggia una volta', async ({ page }) => {
  await pondOn(page);
  await seed(page, { legend: true, lemmas: 3 });
  await page.getByTestId('legend').getByRole('button', { name: 'Salta' }).click();
  // La leggenda si chiude quando la carpa è salvata: prima non si lascia la pagina.
  await expect(page.getByTestId('legend')).toHaveCount(0);
  await growMascot(page, { forms: ['fry', 'carp'], celebrated: ['fry'] });
  const party = page.getByTestId('ceremony');
  await expect(party).toContainText('è diventata una carpa');
  await party.getByRole('button', { name: 'Continua' }).click();
  await expect(party).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('home-pond')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(party).toHaveCount(0);
  await expect(page.getByTestId('balance')).toContainText('200');
});

test('il tuffo non copre la carta e finisce da solo', async ({ page }) => {
  await shortPlan(page);
  await page.locator('.home-hero__cta').click();
  const dive = page.locator('.session-dive');
  await expect(dive).toBeAttached();
  const box = await dive.boundingBox();
  if (box) {
    const header = await page.locator('.shell__header').boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(header!.y + header!.height);
  }
  await expect(dive).toHaveCount(0, { timeout: 1500 });
  await expect(page.locator('.exercise__prompt')).toBeVisible();
});
