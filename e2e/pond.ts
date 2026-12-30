// Aiuto per i test dello stagno: accende le novità e cambia la carpa salvata, per provare forme che chiedono mesi di studio.
import type { Page } from '@playwright/test';

export async function pondOn(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('hanzi.prova.stagno', '1'));
}

export interface FakeMascot {
  forms: string[];
  /** Traguardo HSK. */
  level?: number;
  /** Forme già festeggiate: di norma tutte. */
  celebrated?: string[];
  /** Monete in più nel registro. */
  coins?: number;
  name?: string;
}

/** Riscrive la carpa di adesso come se fosse cresciuta studiando. */
export async function growMascot(page: Page, fake: FakeMascot): Promise<void> {
  await page.evaluate(async (f) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const tx = db.transaction(['mascots', 'coinMoves'], 'readwrite');
    const store = tx.objectStore('mascots');
    const at = new Date().toISOString();
    const all = store.getAll();
    all.onsuccess = () => {
      const g = all.result.sort((a, b) => b.generation - a.generation)[0];
      store.put({
        ...g,
        level: f.level ?? g.level,
        name: f.name ?? g.name,
        // Nel traguardo HSK 1: 460 parole bastano per il drago, 0 lasciano la forma scritta qui.
        best: f.forms.includes('dragon') ? 460 : g.best,
        reached: Object.fromEntries(f.forms.map((x) => [x, { at, source: 'study' }])),
        celebrated: f.celebrated ?? f.forms,
      });
    };
    if (f.coins)
      tx.objectStore('coinMoves').put({
        id: 'prova',
        kind: 'topup',
        amount: f.coins,
        origin: 'earned',
        at,
        ref: '',
      });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, fake);
  await page.reload();
  await page.getByRole('heading', { level: 1 }).first().waitFor();
}
