// Aiuto per i test end-to-end: apre un gruppo della pagina Statistiche (i gruppi partono chiusi).
import type { Page } from '@playwright/test';

export async function openFold(page: Page, name: string): Promise<void> {
  const fold = page.locator('.stats-fold').filter({
    has: page.locator('.stats-fold__title', { hasText: new RegExp(`^${name}$`) }),
  });
  await fold.locator('summary').click();
  await fold.locator('.stats-fold__body').waitFor();
}
