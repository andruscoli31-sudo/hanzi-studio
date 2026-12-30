// Test end-to-end del giro del tutor: istruzioni, risposta incollata, sessione, rinvio, ripresa, archivio, errori.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { settingSaved } from './saved';
import { seed } from './seed';
import { giorno, risposta, testo } from './tutor-aiuto';

test.use({
  viewport: { width: 390, height: 844 },
  permissions: ['clipboard-read', 'clipboard-write'],
});

const add = async (page: Page, answer: string) => {
  await page.goto('/contenuti/aggiungi');
  await page.getByLabel('Risposta dell’AI').fill(answer);
  await page.getByRole('button', { name: 'Aggiungi subito' }).click();
};
const cards = (page: Page) =>
  seed(page, {
    lemmas: 4,
    withStates: { count: 4, competencies: ['recognition'] },
    settings: { 'srs.competencies': ['recognition'] },
  });

test('copio le istruzioni, incollo la risposta e trovo il testo all’inizio della sessione', async ({
  page,
}) => {
  // Di mattina: dalle 17 la Home invita a preparare il giorno dopo, con un altro testo.
  const morning = new Date();
  morning.setHours(10, 0, 0, 0);
  await page.clock.install({ time: morning });
  await cards(page);
  await page.goto('/');
  await page.getByRole('link', { name: /Prepara un testo con la tua AI/ }).click();
  await page.getByRole('radio', { name: 'Oggi' }).check({ force: true });
  await page.getByRole('button', { name: 'Copia le istruzioni' }).click();
  await expect(page.getByText('Copiato. Incollalo')).toBeVisible();
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain('hanzi-studio/import@2');
  expect(prompt).toContain(giorno());
  expect(prompt).toContain('Resoconto dello studente');

  await page.evaluate((s) => navigator.clipboard.writeText(s), risposta(testo()));
  await page.getByRole('button', { name: 'Incolla' }).click();
  await page.getByRole('button', { name: 'Aggiungi subito' }).click();
  await expect(page.getByTestId('import-done')).toContainText('La prima volta in tram');

  await page.goto('/allenamento/sessione');
  await expect(page.getByRole('heading', { name: '第一次坐电车' })).toBeVisible();
  // Aiuti a richiesta: pinyin e traduzione partono come dice la preferenza, la parola si apre con un tocco.
  await page.getByRole('button', { name: 'Traduzione' }).click();
  await expect(page.getByText('Ieri mattina mi sono alzata tardi.')).toBeVisible();
  await page
    .getByRole('button', { name: /^电车|电车/ })
    .first()
    .click();
  const sheet = page.getByTestId('activity-word');
  await expect(sheet).toContainText('tram');
  await sheet.getByRole('button', { name: 'Bozze' }).click();
  await expect(sheet.getByRole('link', { name: 'Apri' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Chiudi' }).click();

  await page.getByRole('button', { name: 'Vai alle domande' }).click();
  await page.getByRole('button', { name: 'Costa meno' }).click();
  await expect(page.getByText('已经走了: era già partito.')).toBeVisible();

  // Uscendo a metà si riprende da qui, con la risposta già data.
  await page.goto('/');
  await page.getByRole('link', { name: 'Riprendi' }).click();
  await expect(page.getByText('Domanda 1 di 2')).toBeVisible();
  await expect(page.getByRole('button', { name: /Costa meno/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByRole('button', { name: 'Falso' }).click();
  await page.getByLabel('Perché?').fill('Ha dimenticato la fermata');
  await page.reload();
  await expect(page.getByLabel('Perché?')).toHaveValue('Ha dimenticato la fermata');
  await page.getByRole('button', { name: 'Confronta con la soluzione' }).click();
  await expect(page.getByText('Si dimentica di scendere')).toBeVisible();
  await page.getByRole('button', { name: 'Giusta', exact: true }).click();
  await page.getByRole('button', { name: 'Concludi' }).click();
  await expect(page.getByTestId('activity-done')).toContainText(
    'Risposte giuste: 1 su 2',
  );

  // Finito: la sessione torna quella di sempre e l'attività sta tra le completate.
  await page.goto('/allenamento/sessione');
  await expect(page.locator('.session__progress')).toContainText('0/');
  await page.goto('/contenuti');
  await expect(page.getByTestId('contents-done')).toContainText('第一次坐电车');
});

test('«Più tardi oggi» lascia subito le carte e il testo resta in Home', async ({
  page,
}) => {
  await cards(page);
  await add(page, risposta(testo()));
  await expect(page.getByTestId('import-done')).toBeVisible();
  await page.goto('/allenamento/sessione');
  await page.getByRole('button', { name: 'Più tardi oggi' }).click();
  await expect(page.locator('.session__progress')).toContainText('0/');
  await page.goto('/');
  await expect(page.getByTestId('home-activity')).toContainText('第一次坐电车');
  await page.goto('/allenamento/sessione');
  await expect(page.locator('.session__progress')).toContainText('0/');
});

test('tra le carte: il testo arriva a metà e poi si continua dalla stessa carta', async ({
  page,
}) => {
  await cards(page);
  await add(page, risposta(testo()));
  await expect(page.getByTestId('import-done')).toBeVisible();
  await page.goto('/impostazioni');
  await page.getByRole('radio', { name: 'Tra le carte' }).check({ force: true });
  await settingSaved(page, 'srs.tutorMoment', 'middle');
  await page.goto('/allenamento/sessione');
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('.session__progress')).toContainText(`${i}/4`);
    await page.locator('.exercise__hanzi').click();
    await page.getByRole('button', { name: /^Bene/ }).click();
  }
  await expect(page.getByRole('heading', { name: '第一次坐电车' })).toBeVisible();
  await expect(page.locator('.session__progress')).toBeHidden();
  await page.getByRole('button', { name: 'Più tardi oggi' }).click();
  await expect(page.locator('.session__progress')).toContainText('2/4');
});

test('giro serale: nota, copia con il resoconto, incolla e domani è pronto', async ({
  page,
}) => {
  await cards(page);
  await add(page, risposta(testo()));
  await expect(page.getByTestId('import-done')).toBeVisible();
  // Una risposta sbagliata di oggi al contenuto.
  await page.goto('/allenamento/sessione');
  await page.getByRole('button', { name: 'Vai alle domande' }).click();
  await page.getByRole('button', { name: 'Costa meno' }).click();
  await expect(page.getByText('Sbagliato')).toBeVisible();

  const evening = new Date();
  evening.setHours(21, 0, 0, 0);
  await page.clock.setFixedTime(evening);
  await page.goto('/contenuti/aggiungi');
  await expect(page.getByRole('radio', { name: 'Domani' })).toBeChecked();
  const parts = page.getByTestId('report-parts');
  await expect(parts).toContainText('Le mie risposte ai contenuti (1)');
  await parts.getByRole('textbox').fill('Domani vorrei un dialogo');
  const copy = page.getByRole('button', { name: 'Copia le istruzioni' });
  const copied = () => page.evaluate(() => navigator.clipboard.readText());
  await copy.click();
  await expect.poll(copied).toContain('> Domani vorrei un dialogo');
  expect(await copied()).toContain('risposta: Costa meno');
  expect(await copied()).toContain(giorno(1));

  // Ognuna delle due parti si toglie da sola.
  await parts.getByText('Le mie risposte ai contenuti').click();
  await copy.click();
  await expect.poll(copied).not.toContain('risposta: Costa meno');
  expect(await copied()).toContain('Domani vorrei un dialogo');
  await parts.getByText('La mia nota per il tutor').click();
  await copy.click();
  await expect.poll(copied).not.toContain('Domani vorrei un dialogo');

  const next = {
    ...testo(giorno(1)),
    title: { ...testo().title, zh: '新的朋友' },
    sentences: testo().sentences.slice(2),
  };
  await page.getByLabel('Risposta dell’AI').fill(risposta(next));
  await page.getByRole('button', { name: 'Aggiungi subito' }).click();
  await expect(page.getByTestId('import-done')).toContainText('Aggiunto per domani');
  await page.goto('/contenuti');
  await expect(page.getByTestId('contents-coming')).toContainText('新的朋友');
});

test('un contenuto non fatto passa in archivio; una risposta sbagliata si spiega', async ({
  page,
}) => {
  await cards(page);
  await add(page, risposta(testo()));
  await expect(page.getByTestId('import-done')).toBeVisible();
  // Il giorno dopo.
  await page.clock.install({ time: Date.now() + 86_400_000 });
  await page.goto('/contenuti');
  await expect(page.getByTestId('contents-missed')).toContainText('第一次坐电车');

  const broken = testo();
  broken.id = 'rotta';
  broken.questions[0].answer = 'Nessuna delle tre';
  await add(page, risposta(broken));
  const problems = page.getByTestId('import-problems');
  await expect(problems).toContainText('Nella domanda 1 non si capisce');
  await problems.getByRole('button', { name: 'Copia il messaggio per l’AI' }).click();
  await expect(problems).toContainText('Messaggio copiato.');
  const message = await page.evaluate(() => navigator.clipboard.readText());
  expect(message).toContain('questions[0].answer');
});
