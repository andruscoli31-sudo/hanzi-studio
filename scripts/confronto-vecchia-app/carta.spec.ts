// Screenshot della carta del ripasso: vecchia app e nuova, fronte e retro (stesso tema e schermo). Non fa parte di test:e2e.
import { test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { seed } from '../../e2e/seed';

const OUT = 'docs/screenshots/confronto-vecchia-app';

test('carta del ripasso, telefono chiaro', async ({ browser }) => {
  mkdirSync(OUT, { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    colorScheme: 'light',
    locale: 'it-IT',
  });
  const newPage = await ctx.newPage();
  await seed(newPage, {
    lemmas: 8,
    withStates: { count: 8, competencies: ['recognition'] },
  });
  await newPage.goto('/allenamento/sessione?modo=allenamento&c=recognition&nuovi=0');
  await newPage
    .getByTestId('writing-pad')
    .waitFor({ state: 'hidden', timeout: 1000 })
    .catch(() => undefined);
  await newPage.waitForTimeout(800);
  await newPage.screenshot({ path: `${OUT}/carta-telefono-light-nuova.png` });
  await ctx.close();
});
