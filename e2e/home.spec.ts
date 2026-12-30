// Test end-to-end della Home: anello, serie, pulsanti di avvio, filtro per categoria e obiettivi.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('Home: anello, tre obiettivi e pulsanti che portano alle sessioni giuste', async ({
  page,
}) => {
  await seed(page, {
    lemmas: 12,
    withStates: { count: 8, competencies: ['recognition'] },
  });
  await expect(page.getByTestId('day-goals').locator('li')).toHaveCount(3);

  await expect(
    page.getByRole('link', { name: 'Continua ripasso' }).first(),
  ).toHaveAttribute('href', /modo=oggi/);
  await expect(page.getByRole('link', { name: 'Libero' })).toHaveAttribute(
    'href',
    /modo=extra/,
  );
  await expect(page.getByRole('link', { name: 'Scrittura' }).first()).toHaveAttribute(
    'href',
    /c=writing/,
  );
});

test('Home: il filtro per categoria entra nel link di «Continua ripasso»', async ({
  page,
}) => {
  await seed(page, { lemmas: 2 });
  // Una categoria di esempio, scritta direttamente nel database di prova.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('categories', 'readwrite');
      tx.objectStore('categories').put({
        id: 'cat-test',
        name: 'Viaggi',
        parentId: null,
        order: 0,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.goto('/');
  await page.getByLabel('Su cosa lavorare').selectOption('cat-test');
  await expect(
    page.getByRole('link', { name: 'Continua ripasso' }).first(),
  ).toHaveAttribute('href', /cat=cat-test/);
});
