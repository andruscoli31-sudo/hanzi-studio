// Test end-to-end del resoconto per il tutor: file scaricato, copia con lo stesso testo, giorno passato.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { seed } from './seed';

const jsonOf = (md: string) => JSON.parse(/```json\n([\s\S]*?)\n```/.exec(md)![1]);

test('resoconto per il tutor: scarica, copia e giorno passato', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await seed(page, {
    lemmas: 5,
    withStates: { count: 3, competencies: ['recognition'] },
  });
  await page.goto('/archivio/import-export');
  const section = page.getByRole('region', { name: 'Resoconto per il tutor' });
  const today = await section.getByLabel('Giorno del resoconto').inputValue();
  expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    section.getByRole('button', { name: 'Scarica il resoconto' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(`hanzi-studio-report-${today}.md`);
  const file = readFileSync((await download.path())!, 'utf-8');
  const report = jsonOf(file);
  expect(report.schemaVersion).toBe(1);
  expect(report.metadata).toMatchObject({
    date: today,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  expect(file).toContain(`# Hanzi Studio — resoconto del ${today}`);

  // La copia ha lo stesso contenuto (cambia solo l'ora di generazione).
  await section.getByRole('button', { name: 'Copia resoconto' }).click();
  await expect(section.getByRole('status')).toContainText('copiato');
  const copied = jsonOf(await page.evaluate(() => navigator.clipboard.readText()));
  expect(copied.snapshot).toEqual(report.snapshot);
  expect(copied.today).toEqual(report.today);

  await section.getByLabel('Giorno del resoconto').fill('2026-01-15');
  const [past] = await Promise.all([
    page.waitForEvent('download'),
    section.getByRole('button', { name: 'Scarica il resoconto' }).click(),
  ]);
  expect(past.suggestedFilename()).toBe('hanzi-studio-report-2026-01-15.md');
  const old = jsonOf(readFileSync((await past.path())!, 'utf-8'));
  expect(old.metadata.warnings.map((w: { code: string }) => w.code)).toContain(
    'pastDate',
  );
});
