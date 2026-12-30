// Obiettivi del giorno in Home: si aprono già filtrati, si completano da qualunque strada e si barrano.
import { expect, test } from '@playwright/test';
import { seed } from './seed';

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('hanzi.prova.stagno', '1'));
});

test('tre obiettivi: il ripasso si apre, si completa e si barra', async ({ page }) => {
  await seed(page, {
    lemmas: 12,
    withStates: { count: 6, competencies: ['recognition'] },
    settings: { 'srs.competencies': ['recognition'], 'srs.newCardsPerDay': 0 },
  });
  const goals = page.getByTestId('day-goals').getByRole('button');
  await expect(goals).toHaveCount(3);
  await expect(goals.first()).toContainText('Ripassa 6 carte');
  await expect(goals.first()).toContainText('0 / 6');
  // Il numero del ripasso e il pulsante per iniziare si vedono senza scorrere.
  await expect(page.locator('.home-hero__cta')).toBeInViewport({ ratio: 1 });

  await goals.first().click();
  await expect(page).toHaveURL(/sessione\?modo=oggi/);
  for (let i = 0; i < 6; i++) {
    await expect(page.locator('.session__progress')).toContainText(`${i}/`);
    await page.locator('.exercise__prompt').click();
    await page
      .getByRole('group', { name: 'Come è andata?' })
      .getByRole('button', { name: /Bene/ })
      .click();
  }
  await page.getByRole('link', { name: 'Torna a Oggi' }).click();
  await expect(goals.first()).toHaveAttribute('data-done', 'true');
  // Il piano resta quello anche dopo una ricarica.
  await page.reload();
  await expect(goals.first()).toContainText('Ripassa 6 carte');
  await expect(goals.first()).toHaveAttribute('data-done', 'true');
});

test('una struttura di grammatica e una lettura si aprono dal loro obiettivo', async ({
  page,
}) => {
  await seed(page, { lemmas: 3, settings: { 'srs.newCardsPerDay': 5 } });
  const goals = page.getByTestId('day-goals');
  await expect(goals.getByRole('button')).toHaveCount(3);
  await expect(goals).toContainText('Impara 3 parole nuove');
  await goals.getByRole('button', { name: /grammatica/ }).click();
  await expect(page).toHaveURL(/grammatica\/.+\?obiettivo=1/);
  await page.goBack();
  await goals.getByRole('button', { name: /Leggi un testo/ }).click();
  await expect(page).toHaveURL(/immersione\/testo\/.+\?obiettivo=1/);
  await page.getByRole('button', { name: 'Ho finito di leggere' }).click();
  await expect(goals.getByRole('button', { name: /Leggi un testo/ })).toHaveAttribute(
    'data-done',
    'true',
  );
});

test('accoppiamento e punto debole: solo ciò che manca', async ({ page }) => {
  await seed(page, {
    lemmas: 20,
    withStates: {
      count: 20,
      competencies: ['recognition', 'pinyin'],
      dueOffsetMs: 5 * 86_400_000,
    },
    matching: true,
    settings: { 'srs.competencies': ['recognition', 'pinyin'], 'srs.newCardsPerDay': 0 },
  });
  await page.goto('/allenamento/sessione?modo=allenamento&giri=2');
  await expect(page.locator('.matching, [data-testid="matching"]').first()).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('day-goals')).toContainText('2 giri di accoppiamento');
});
