// Test end-to-end della rete di parole: collegamenti nella scheda lemma (carattere, componente, pronuncia, campo).
import { expect, test } from '@playwright/test';
import { seed } from './seed';

const WORDS = [
  { id: 'w-he', s: '河', p: 'hé', n: 'he2', tags: ['campo:acqua'] },
  { id: 'w-hai', s: '海', p: 'hǎi', n: 'hai3', tags: ['campo:acqua'] },
  { id: 'w-xi', s: '洗', p: 'xǐ', n: 'xi3', tags: [] },
  { id: 'w-xue', s: '学', p: 'xué', n: 'xue2', tags: [] },
  { id: 'w-xuesheng', s: '学生', p: 'xuésheng', n: 'xuesheng2', tags: ['campo:scuola'] },
  { id: 'w-mai', s: '买', p: 'mǎi', n: 'mai3', tags: [] },
  { id: 'w-mai2', s: '卖', p: 'mài', n: 'mai4', tags: [] },
];

test('la scheda mostra le parole collegate per componente, carattere e pronuncia', async ({
  page,
}) => {
  await seed(page, { lemmas: 0 });
  await page.evaluate(async (words) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const tx = db.transaction(['lemmas', 'tags', 'lemmaTags'], 'readwrite');
    const now = new Date().toISOString();
    const tagIds = new Map<string, string>();
    for (const w of words) {
      tx.objectStore('lemmas').put({
        id: w.id,
        simplified: w.s,
        pinyin: w.p,
        pinyinNumeric: w.n,
        pinyinPlain: w.n.replace(/[1-5]/g, ''),
        meaningsIt: [`significato di ${w.s}`],
        meaningsEn: [],
        partOfSpeech: null,
        hskLevel: null,
        notes: '',
        categoryId: null,
        createdAt: now,
        updatedAt: now,
        archived: false,
      });
      for (const name of w.tags) {
        if (!tagIds.has(name)) tagIds.set(name, `tag-${name}`);
        tx.objectStore('tags').put({ id: tagIds.get(name), name });
        tx.objectStore('lemmaTags').put({ lemmaId: w.id, tagId: tagIds.get(name) });
      }
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }, WORDS);

  // La scheda mostra solo il riepilogo: per 河 un collegamento per componente semantico e per campo.
  await page.goto('/archivio/lemma/w-he');
  const section = page.getByRole('region', { name: 'Rete di parole' });
  await expect(section).toBeVisible();
  const summary = section.locator('.network__summary');
  await expect(summary).toContainText('Stesso componente semantico');
  await expect(summary).toContainText('Stesso campo');
  await section.getByRole('link', { name: 'Apri la rete' }).click();
  await expect(page).toHaveURL(/\/archivio\/lemma\/w-he\/rete$/);

  // Mappa: 河 al centro; 海 e 洗 intorno come nodi cliccabili.
  const map = page.getByRole('region', { name: 'Rete di parole' });
  await expect(map.locator('.rmap__centre .rmap__hanzi')).toHaveText('河');
  await expect(map.locator('.rmap__word')).toHaveCount(2);
  await expect(map.getByRole('button', { name: /海/ })).toBeVisible();
  await expect(map.getByRole('button', { name: /洗/ })).toBeVisible();

  // Filtro «Stesso significato» (campo semantico): si attiva, si spegne con «Tutti»; le parole restano visibili.
  const family = map.getByRole('button', { name: /Stesso significato/ });
  await family.click();
  await expect(family).toHaveAttribute('aria-pressed', 'true');
  await expect(map.getByRole('button', { name: /海/ })).toBeVisible();
  await expect(map.getByRole('button', { name: /洗/ })).toBeVisible();
  await map.getByRole('button', { name: 'Tutti' }).click();
  await expect(family).toHaveAttribute('aria-pressed', 'false');

  // Toccare 海 la ingrandisce e apre il pannello; «Rendi centro» la porta al centro (l'indirizzo segue).
  await map.getByRole('button', { name: /海/ }).click();
  await expect(map.getByRole('button', { name: /海/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(map.locator('.rmap__panel')).toContainText('Stesso campo');
  await map.getByRole('button', { name: 'Rendi centro' }).click();
  await expect(page).toHaveURL(/\/archivio\/lemma\/w-hai\/rete$/);
  await expect(map.locator('.rmap__centre .rmap__hanzi')).toHaveText('海');

  // Legame salvato a mano: 河 → 海 come contrario, poi rimosso (archiviato, non cancellato).
  await page.goto('/archivio/lemma/w-he/rete');
  const linked = page.getByRole('region', { name: 'Rete di parole' });
  await linked.getByRole('button', { name: /海/ }).click();
  await linked.getByRole('button', { name: 'Contrario' }).click();
  await expect(linked.locator('.rmap__saved')).toContainText('Contrario');
  await linked.getByRole('button', { name: 'Rimuovi questo legame' }).click();
  await expect(linked.locator('.rmap__saved')).toHaveCount(0);

  // 学 ha il riepilogo «Stesso carattere» (学生).
  await page.goto('/archivio/lemma/w-xue');
  await expect(
    page.getByRole('region', { name: 'Rete di parole' }).locator('.network__summary'),
  ).toContainText('Stesso carattere');

  // 买 e 卖: stessa sillaba, toni diversi: il filtro dedicato porta 卖 in evidenza.
  await page.goto('/archivio/lemma/w-mai/rete');
  const mai = page.getByRole('region', { name: 'Rete di parole' });
  await expect(mai.getByRole('button', { name: /卖/ })).toBeVisible();
  await expect(mai.getByRole('button', { name: 'Stesso suono' })).toBeVisible();
});

test('parole esterne: compaiono nella mappa e si salvano nelle bozze', async ({
  page,
}) => {
  await seed(page, { lemmas: 0 });
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const tx = db.transaction(['lemmas', 'externalWords', 'lemmaRelations'], 'readwrite');
    const now = new Date().toISOString();
    tx.objectStore('lemmas').put({
      id: 'w-he',
      simplified: '河',
      pinyin: 'hé',
      pinyinNumeric: 'he2',
      pinyinPlain: 'he',
      meaningsIt: ['fiume'],
      meaningsEn: [],
      partOfSpeech: null,
      hskLevel: null,
      notes: '',
      categoryId: null,
      createdAt: now,
      updatedAt: now,
      archived: false,
    });
    tx.objectStore('externalWords').put({
      id: 'x-jiang',
      simplified: '江',
      pinyin: 'jiāng',
      gloss: '大的河流',
      hskLevel: null,
      source: 'test',
      createdAt: now,
      archived: false,
    });
    tx.objectStore('lemmaRelations').put({
      id: 'r-jiang',
      fromId: 'w-he',
      toId: 'ext:x-jiang',
      kind: 'hypernym',
      source: 'test',
      createdAt: now,
      archived: false,
    });
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  });

  await page.goto('/archivio/lemma/w-he/rete');
  const map = page.getByRole('region', { name: 'Rete di parole' });
  const ext = map.getByRole('button', { name: /江/ });
  await expect(ext).toBeVisible();
  await ext.click();
  await expect(map.locator('.rmap__panel')).toContainText('Parola esterna');
  await map.getByRole('button', { name: 'Salva nelle bozze' }).click();
  // Dopo il salvataggio la parola è un lemma: il pannello lo dice e «Rendi centro» è disponibile.
  await expect(map.locator('.rmap__panel')).toContainText('Nell’archivio');
  await expect(map.getByRole('button', { name: 'Rendi centro' })).toBeVisible();

  // La bozza è nell'archivio, senza significato italiano: compare tra le bozze.
  await page.goto('/bozze');
  await expect(page.getByText('江').first()).toBeVisible();
});

test('collega: cerca una parola, due tipi di legame e un tag che va su entrambe', async ({
  page,
}) => {
  await seed(page, { lemmas: 0 });
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const tx = db.transaction(['lemmas'], 'readwrite');
    const now = new Date().toISOString();
    const base = {
      pinyinNumeric: 'x',
      pinyinPlain: 'x',
      partOfSpeech: null,
      hskLevel: null,
      notes: '',
      categoryId: null,
      createdAt: now,
      updatedAt: now,
      archived: false,
      meaningsEn: [],
    };
    tx.objectStore('lemmas').put({
      ...base,
      id: 'w-shou',
      simplified: '收',
      pinyin: 'shōu',
      meaningsIt: ['raccogliere'],
    });
    tx.objectStore('lemmas').put({
      ...base,
      id: 'w-huo',
      simplified: '获',
      pinyin: 'huò',
      meaningsIt: ['ottenere'],
    });
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  });

  await page.goto('/archivio/lemma/w-shou');
  await page.getByRole('link', { name: 'Collega' }).click();
  await expect(page).toHaveURL(/\/archivio\/lemma\/w-shou\/collega$/);

  await page.getByRole('searchbox', { name: 'Cerca una parola' }).fill('获');
  await page.getByRole('button', { name: /获/ }).click();
  await page.getByRole('button', { name: 'Sinonimo' }).click();
  await page.getByRole('button', { name: 'Correlato' }).click();
  await page.getByLabel('Tag (facoltativo)').fill('campo:cibo');
  await page.getByRole('button', { name: 'Salva collegamento' }).click();
  await expect(page.getByRole('status')).toContainText('Legami creati: 2');
  await expect(page.getByRole('status')).toContainText('campo:cibo');

  // Il tag è su entrambe le parole.
  await page.goto('/archivio/lemma/w-huo');
  await expect(page.getByText('campo:cibo').first()).toBeVisible();
});
