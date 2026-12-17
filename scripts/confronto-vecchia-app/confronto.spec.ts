// Scatta le stesse pagine nella vecchia app (Hanzi SRS, file statico) e nella nuova, per il confronto dell'aspetto. Non fa parte di test:e2e.
import { test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { seed } from '../../e2e/seed';

const OLD = process.env.OLD_URL ?? 'http://localhost:8090/';
const NEW = process.env.NEW_URL ?? 'http://localhost:4174/';
const OUT = 'docs/screenshots/confronto-vecchia-app';

const PAGES = [
  { name: 'statistiche', oldView: 'stats', newPath: 'statistiche' },
  { name: 'bozze', oldView: 'drafts', newPath: 'bozze' },
  { name: 'impostazioni', oldView: 'set', newPath: 'impostazioni' },
] as const;
const VIEWPORTS = [
  { name: 'telefono', size: { width: 390, height: 844 } },
  { name: 'computer', size: { width: 1280, height: 800 } },
] as const;
const THEMES = ['light', 'dark'] as const;

/** Dati sintetici uguali per le due app: 18 parole comuni, senza dati personali. */
const WORDS = '我 你 他 好 是 不 人 大 中 学 生 吃 喝 水 茶 书 猫 车'.split(' ');
const PINYIN =
  'wǒ nǐ tā hǎo shì bù rén dà zhōng xué shēng chī hē shuǐ chá shū māo chē'.split(' ');
const DAY = 864e5;

function oldSeed(now: number) {
  const cards: unknown[] = [];
  const srs: Record<string, unknown> = {};
  WORDS.forEach((zh, i) => {
    const id = 'c' + i;
    cards.push({
      id,
      src: 'esterno',
      zh,
      py: PINYIN[i],
      it: 'parola ' + i,
      cats: ['HSK 1'],
      tags: [],
      img: null,
      ex: '',
      exPy: '',
      exIt: '',
      added: 1e12 + i,
    });
    const last = now - (5 + i) * DAY;
    if (i < 10)
      srs[id] = {
        reps: 3,
        lapses: 0,
        S: 4,
        D: 5,
        due: now - (i + 1) * 6e4,
        last,
        first: last,
        lg: 3,
        cons: 0,
        eerr: 0,
      };
  });
  return {
    schemaVersion: 23,
    cards,
    srs,
    log: [],
    sents: [],
    notes: [],
    dict: [],
    set: {},
  };
}

for (const theme of THEMES) {
  for (const vp of VIEWPORTS) {
    for (const p of PAGES) {
      test(`${p.name} ${vp.name} ${theme}`, async ({ browser }) => {
        mkdirSync(OUT, { recursive: true });
        const ctx = await browser.newContext({
          viewport: vp.size,
          colorScheme: theme,
          locale: 'it-IT',
        });

        // Vecchia app: i dati stanno in localStorage (chiave hanzisrs.v1) prima del primo avvio.
        const oldPage = await ctx.newPage();
        const data = JSON.stringify(oldSeed(Date.now()));
        await oldPage.addInitScript((d) => {
          if (!localStorage.getItem('hanzisrs.v1'))
            localStorage.setItem('hanzisrs.v1', d);
        }, data);
        await oldPage.goto(OLD);
        await oldPage.waitForTimeout(800);
        await oldPage.evaluate(
          (v) => (window as unknown as { go: (x: string) => void }).go(v),
          p.oldView,
        );
        await oldPage.waitForTimeout(400);
        await oldPage.screenshot({
          path: `${OUT}/${p.name}-${vp.name}-${theme}-vecchia.png`,
          fullPage: true,
        });

        // Nuova app: stessi dati sintetici inseriti nell'archivio di test.
        const newPage = await ctx.newPage();
        await seed(newPage, {
          lemmas: WORDS.length,
          withStates: { count: 10, competencies: ['recognition'] },
        });
        await newPage.goto(NEW + p.newPath);
        await newPage.waitForTimeout(600);
        await newPage.screenshot({
          path: `${OUT}/${p.name}-${vp.name}-${theme}-nuova.png`,
          fullPage: true,
        });
        await ctx.close();
      });
    }
  }
}
