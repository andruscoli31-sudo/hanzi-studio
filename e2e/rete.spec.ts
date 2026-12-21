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

  await page.goto('/archivio/lemma/w-he');
  const section = page.getByRole('region', { name: 'Rete di parole' });
  await expect(section).toBeVisible();

  // 河 e 海 hanno lo stesso componente semantico 氵; 洗 pure.
  const semantic = section.locator('.network__group--sameSemantic');
  await expect(semantic.getByRole('link', { name: /海/ })).toBeVisible();
  await expect(semantic.getByRole('link', { name: /洗/ })).toBeVisible();
  // Il campo semantico è il tag campo:, senza prefisso.
  await expect(
    section.locator('.network__group--sameField').getByRole('link', { name: /海/ }),
  ).toBeVisible();
  // Il carattere in comune porta a 学生 solo dalla sua scheda.
  await page.goto('/archivio/lemma/w-xue');
  await expect(
    page
      .getByRole('region', { name: 'Rete di parole' })
      .getByRole('link', { name: /学生/ }),
  ).toBeVisible();

  // 买 e 卖: stessa sillaba, toni diversi.
  await page.goto('/archivio/lemma/w-mai');
  await expect(
    page.locator('.network__group--sameSyllables').getByRole('link', { name: /卖/ }),
  ).toBeVisible();

  // Il collegamento porta alla scheda della parola.
  await page.goto('/archivio/lemma/w-he');
  await section.getByRole('link', { name: /海/ }).first().click();
  await expect(page).toHaveURL(/\/archivio\/lemma\/w-hai$/);
  await expect(page.getByRole('heading', { level: 1, name: '海' })).toBeVisible();
});
