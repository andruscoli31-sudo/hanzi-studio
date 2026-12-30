// Aiuto per i test: aspetta che un'impostazione sia salvata davvero, prima di lasciare la pagina.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export async function settingSaved(
  page: Page,
  key: string,
  value: unknown,
): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        (k) =>
          new Promise<unknown>((resolve, reject) => {
            const open = indexedDB.open('hanzi-studio');
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const db = open.result;
              const get = db.transaction('settings').objectStore('settings').get(k);
              get.onsuccess = () => {
                db.close();
                resolve((get.result as { value?: unknown } | undefined)?.value);
              };
            };
          }),
        key,
      ),
    )
    .toEqual(value);
}
