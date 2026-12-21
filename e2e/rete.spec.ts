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

  // Albero: la radice è 河 e si apre da sola con i suoi vicini; «Nascondi» chiude il ramo.
  const tree = page.getByRole('region', { name: 'Rete di parole' });
  await expect(
    tree.locator('.rtree__node--root > .rtree__card .rtree__hanzi'),
  ).toHaveText('河');
  await expect(tree.locator('.rtree__child')).toHaveCount(2);
  await tree
    .locator('.rtree__node--root')
    .getByRole('button', { name: 'Nascondi' })
    .click();
  await expect(tree.locator('.rtree__child')).toHaveCount(0);
  await tree
    .locator('.rtree__node--root')
    .getByRole('button', { name: 'Mostra legami' })
    .click();
  await expect(tree.locator('.rtree__child')).toHaveCount(2);
  await expect(
    tree.locator('.rtree__child .rtree__hanzi', { hasText: '海' }),
  ).toBeVisible();
  await expect(
    tree.locator('.rtree__child .rtree__hanzi', { hasText: '洗' }),
  ).toBeVisible();

  // Filtro: spento «Stesso componente semantico», 洗 (solo quel legame) sparisce, 海 resta per il campo.
  await tree.getByRole('button', { name: /Stesso componente semantico/ }).click();
  await expect(
    tree.getByRole('button', { name: /Stesso componente semantico/ }),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(tree.locator('.rtree__child')).toHaveCount(1);
  await expect(
    tree.locator('.rtree__child .rtree__hanzi', { hasText: '海' }),
  ).toBeVisible();
  await tree.getByRole('button', { name: 'Tutti' }).click();
  await expect(tree.locator('.rtree__child')).toHaveCount(2);

  // Centra su 海: la pagina cambia radice e l'indirizzo segue.
  await tree
    .locator('.rtree__child', { hasText: '海' })
    .first()
    .getByRole('button', { name: 'Centra' })
    .click();
  await expect(page).toHaveURL(/\/archivio\/lemma\/w-hai\/rete$/);
  await expect(
    tree.locator('.rtree__node--root > .rtree__card .rtree__hanzi'),
  ).toHaveText('海');

  // Il carattere in comune: 学 ha il riepilogo «Stesso carattere» (学生).
  await page.goto('/archivio/lemma/w-xue');
  await expect(
    page.getByRole('region', { name: 'Rete di parole' }).locator('.network__summary'),
  ).toContainText('Stesso carattere');

  // 买 e 卖: stessa sillaba, toni diversi, con il legame colorato come chip.
  await page.goto('/archivio/lemma/w-mai/rete');
  const maiTree = page.getByRole('region', { name: 'Rete di parole' });
  await expect(
    maiTree
      .locator('.rtree__child', { hasText: '卖' })
      .locator('.rtree__kind', { hasText: 'Stessa pronuncia, tono diverso' }),
  ).toBeVisible();

  // Dall'albero si apre la scheda della parola.
  await maiTree
    .locator('.rtree__child', { hasText: '卖' })
    .first()
    .getByRole('link', { name: 'Scheda' })
    .click();
  await expect(page).toHaveURL(/\/archivio\/lemma\/w-mai2$/);
  await expect(page.getByRole('heading', { level: 1, name: '卖' })).toBeVisible();
});
